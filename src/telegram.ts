// One BondX Telegram bot for everything:
//  - doctors link a site with t.me/<bot>?start=<token> and get lead notifications with status buttons;
//  - anyone can search the lecture library channel (posts are indexed as they are published),
//    and the bot copies the chosen lecture into their chat, so the channel itself can stay private;
//  - admins link their own chat, index old posts, and broadcast from the admin panel.
import type { Env, SiteRow } from './env';
import { esc, getSetting, json, now, putSetting, randomId, safeEqual } from './util';

const STATUS_LABEL: Record<string, string> = { new: 'جديد', called: 'اتصلت بيه', booked: 'اتحجز', cancelled: 'ملغي' };
export const DEFAULT_CHANNEL = 'dental_library_eg';
const PAGE = 8;

export const DEFAULT_WELCOME =
  'أهلًا {name} 👋\n' +
  'أنا بوت مكتبة طب الأسنان.\n\n' +
  '🔎 ابعتلي اسم المحاضرة أو الموضوع وأنا أدورلك عليه في القناة.\n' +
  'مثلًا: endo أو تركيبات أو implant\n\n' +
  '🆕 /latest آخر المحاضرات\n' +
  '❓ /help المساعدة';

export const BOT_COMMANDS = [
  { command: 'start', description: 'ابدأ' },
  { command: 'search', description: 'دوّر على محاضرة' },
  { command: 'latest', description: 'آخر المحاضرات' },
  { command: 'help', description: 'المساعدة' },
];

// ---------- Bot API ----------

export interface TgResult { ok: boolean; result?: any; description?: string; error_code?: number; parameters?: { retry_after?: number } }

export async function tg(env: Env, method: string, body: unknown): Promise<TgResult> {
  if (!env.TG_BOT_TOKEN) return { ok: false, description: 'TG_BOT_TOKEN is not set' };
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
    return (await r.json()) as TgResult;
  } catch (e) {
    return { ok: false, description: String((e as Error)?.message || e) };
  }
}

export async function tgForm(env: Env, method: string, form: FormData): Promise<TgResult> {
  if (!env.TG_BOT_TOKEN) return { ok: false, description: 'TG_BOT_TOKEN is not set' };
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/${method}`, { method: 'POST', body: form });
    return (await r.json()) as TgResult;
  } catch (e) {
    return { ok: false, description: String((e as Error)?.message || e) };
  }
}

/** Downloads a Telegram file (e.g. the channel photo) without exposing the token to the browser. */
export async function tgFile(env: Env, fileId: string): Promise<Response | null> {
  const f = await tg(env, 'getFile', { file_id: fileId });
  if (!f.ok || !f.result?.file_path) return null;
  const r = await fetch(`https://api.telegram.org/file/bot${env.TG_BOT_TOKEN}/${f.result.file_path}`);
  return r.ok ? r : null;
}

export async function botUsername(env: Env): Promise<string | null> {
  if (!env.TG_BOT_TOKEN) return null;
  const cached = await getSetting<string | null>(env, 'tg_bot_username', null);
  if (cached) return cached;
  const r = await tg(env, 'getMe', {});
  const u = r?.result?.username as string | undefined;
  if (u) await putSetting(env, 'tg_bot_username', u);
  return u ?? null;
}

export async function setupWebhook(env: Env, appOrigin: string): Promise<{ ok: boolean; detail: unknown }> {
  if (!env.TG_BOT_TOKEN) return { ok: false, detail: 'TG_BOT_TOKEN is not set' };
  if (!env.TG_WEBHOOK_SECRET) return { ok: false, detail: 'TG_WEBHOOK_SECRET is not set' };
  const r = await tg(env, 'setWebhook', {
    url: `${appOrigin}/tg/webhook`,
    secret_token: env.TG_WEBHOOK_SECRET,
    allowed_updates: ['message', 'edited_message', 'callback_query', 'channel_post', 'edited_channel_post', 'my_chat_member'],
    drop_pending_updates: false,
  });
  await env.DB.prepare("DELETE FROM settings WHERE key = 'tg_bot_username'").run();
  const name = await botUsername(env);
  const cmds = await tg(env, 'setMyCommands', { commands: BOT_COMMANDS });
  return { ok: !!r?.ok, detail: { setWebhook: r, setMyCommands: cmds, bot: name } };
}

// ---------- channel + admins ----------

export interface Channel { username: string; id?: string; title?: string }

export async function getChannel(env: Env): Promise<Channel> {
  const c = await getSetting<Channel | null>(env, 'tg_channel', null);
  return c && (c.username || c.id) ? c : { username: DEFAULT_CHANNEL };
}

/** What to pass as chat_id for the channel. */
export const channelRef = (ch: Channel) => ch.id || '@' + ch.username;

function isOurChannel(ch: Channel, chat: any): boolean {
  if (!chat || chat.type !== 'channel') return false;
  if (ch.id && String(chat.id) === ch.id) return true;
  return !!(ch.username && chat.username && String(chat.username).toLowerCase() === ch.username.toLowerCase());
}

export function postLink(ch: Channel, messageId: number): string {
  if (ch.username) return `https://t.me/${ch.username}/${messageId}`;
  return `https://t.me/c/${String(ch.id || '').replace(/^-100/, '')}/${messageId}`;
}


export async function adminChats(env: Env): Promise<string[]> {
  return getSetting<string[]>(env, 'tg_admins', []);
}

// ---------- search index ----------

/** Arabic + Latin normalization so "أسنان", "اسنان" and "الأسنان" all match. */
export function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function postKind(m: any): string {
  if (m.video || m.video_note || m.animation) return 'video';
  if (m.document) return /pdf/i.test(m.document.mime_type || m.document.file_name || '') ? 'pdf' : 'file';
  if (m.audio || m.voice) return 'audio';
  if (m.photo) return 'photo';
  return 'text';
}

const KIND_ICON: Record<string, string> = { video: '🎬', pdf: '📕', file: '📎', audio: '🎧', photo: '🖼', text: '📝' };

function postTitle(text: string): string {
  const line = text.split('\n').map(l => l.replace(/[#*_`~|]+/g, ' ').replace(/\s+/g, ' ').trim()).find(l => l.length > 1) || '';
  return line.length > 56 ? line.slice(0, 55) + '…' : line;
}

/** Stores (or updates) one channel post. Returns false when there is nothing to index. */
export async function indexPost(env: Env, chatId: string, messageId: number, m: any): Promise<boolean> {
  const text = String(m.text || m.caption || '');
  const fname = String(m.document?.file_name || m.video?.file_name || m.audio?.title || m.audio?.file_name || '');
  const full = [text, fname].filter(Boolean).join('\n').slice(0, 4000);
  const grp = m.media_group_id ? String(m.media_group_id) : null;
  // Album parts without a caption are kept (unsearchable) so the whole album can be sent.
  if (!full.trim() && !grp) return false;
  const kind = postKind(m);
  await env.DB.prepare(
    `INSERT INTO channel_posts (chat_id, message_id, title, text, norm, kind, date, grp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (chat_id, message_id) DO UPDATE SET title = excluded.title, text = excluded.text, norm = excluded.norm, kind = excluded.kind, grp = excluded.grp`
  ).bind(chatId, messageId, postTitle(full) || `#${messageId}`, full, normText(full), kind, (m.date ? m.date * 1000 : now()), grp).run();
  return !!full.trim();
}

const likeEsc = (s: string) => s.replace(/[\\%_]/g, c => '\\' + c);

async function searchPosts(env: Env, ch: Channel, q: string, offset: number) {
  const words = normText(q).split(' ').filter(w => w.length >= 2).slice(0, 6);
  if (!words.length || !ch.id) return { rows: [] as any[], total: 0 };
  const where = words.map(() => "norm LIKE ? ESCAPE '\\'").join(' AND ');
  const binds = words.map(w => `%${likeEsc(w)}%`);
  const total = await env.DB.prepare(`SELECT COUNT(*) AS n FROM channel_posts WHERE chat_id = ? AND ${where}`).bind(ch.id, ...binds).first<{ n: number }>();
  const rows = await env.DB.prepare(`SELECT message_id, title, kind FROM channel_posts WHERE chat_id = ? AND ${where} ORDER BY message_id DESC LIMIT ? OFFSET ?`)
    .bind(ch.id, ...binds, PAGE, offset).all<any>();
  return { rows: rows.results, total: total?.n ?? 0 };
}

async function latestPosts(env: Env, ch: Channel, offset: number) {
  if (!ch.id) return { rows: [] as any[], total: 0 };
  const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM channel_posts WHERE chat_id = ? AND norm != ''").bind(ch.id).first<{ n: number }>();
  const rows = await env.DB.prepare("SELECT message_id, title, kind FROM channel_posts WHERE chat_id = ? AND norm != '' ORDER BY message_id DESC LIMIT ? OFFSET ?")
    .bind(ch.id, PAGE, offset).all<any>();
  return { rows: rows.results, total: total?.n ?? 0 };
}

function resultsKeyboard(rows: any[], total: number, offset: number, prefix: 's' | 't') {
  const kb: any[][] = rows.map(r => [{ text: `${KIND_ICON[r.kind] || '📝'} ${r.title}`, callback_data: `p:${r.message_id}` }]);
  const nav: any[] = [];
  if (offset > 0) nav.push({ text: '→ السابق', callback_data: `${prefix}:${Math.max(0, offset - PAGE)}` });
  if (offset + PAGE < total) nav.push({ text: 'التالي ←', callback_data: `${prefix}:${offset + PAGE}` });
  if (nav.length) kb.push(nav);
  return { inline_keyboard: kb };
}

function pageNote(total: number, offset: number) {
  return total > PAGE ? `\n(${offset + 1} لـ ${Math.min(offset + PAGE, total)} من ${total})` : '';
}

async function sendSearch(env: Env, chatId: string, q: string, offset: number, editId?: number) {
  const ch = await getChannel(env);
  const { rows, total } = await searchPosts(env, ch, q, offset);
  let text: string;
  let markup: any;
  if (!total) {
    text = `ملقتش حاجة عن «${esc(q)}» 😕\nجرّب كلمة تانية أو اسم أقصر، أو شوف /latest`;
    markup = undefined;
  } else {
    text = `🔎 لقيت <b>${total}</b> نتيجة عن «${esc(q)}»${pageNote(total, offset)}\nاختار المحاضرة وأنا أبعتهالك هنا 👇`;
    markup = resultsKeyboard(rows, total, offset, 's');
  }
  if (editId) await tg(env, 'editMessageText', { chat_id: chatId, message_id: editId, text, parse_mode: 'HTML', reply_markup: markup });
  else await tg(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', reply_markup: markup });
}

/** Copies a lecture (the whole album if it is one) from the channel into the user's chat. */
async function deliverPost(env: Env, chatId: string, messageId: number): Promise<string> {
  const ch = await getChannel(env);
  if (!ch.id) return 'المكتبة مش متظبطة لسه';
  const row = await env.DB.prepare('SELECT grp FROM channel_posts WHERE chat_id = ? AND message_id = ?').bind(ch.id, messageId).first<{ grp: string | null }>();
  if (!row) return 'المحاضرة دي مش موجودة';
  let ids = [messageId];
  if (row.grp) {
    const g = await env.DB.prepare('SELECT message_id FROM channel_posts WHERE chat_id = ? AND grp = ? ORDER BY message_id LIMIT 10').bind(ch.id, row.grp).all<{ message_id: number }>();
    if (g.results.length) ids = g.results.map(r => r.message_id);
  }
  const protect = await getSetting<boolean>(env, 'tg_protect', false);
  const r = ids.length > 1
    ? await tg(env, 'copyMessages', { chat_id: chatId, from_chat_id: ch.id, message_ids: ids, protect_content: protect })
    : await tg(env, 'copyMessage', { chat_id: chatId, from_chat_id: ch.id, message_id: messageId, protect_content: protect });
  if (r.ok) return 'اتبعتت ✓';
  if (/not found|MESSAGE_ID_INVALID|message to copy/i.test(r.description || '')) {
    await env.DB.prepare('DELETE FROM channel_posts WHERE chat_id = ? AND message_id IN (' + ids.map(() => '?').join(',') + ')').bind(ch.id, ...ids).run();
    return 'المحاضرة دي اتشالت من المكتبة';
  }
  return 'مقدرتش أبعتها دلوقتي، جرّب تاني';
}

async function sendLatest(env: Env, chatId: string, offset: number, editId?: number) {
  const ch = await getChannel(env);
  const { rows, total } = await latestPosts(env, ch, offset);
  const text = total ? `🆕 آخر المحاضرات${pageNote(total, offset)}` : 'لسه مفيش محاضرات متسجلة عندي. أول ما يتنشر جديد في القناة هيظهر هنا.';
  const markup = total ? resultsKeyboard(rows, total, offset, 't') : undefined;
  if (editId) await tg(env, 'editMessageText', { chat_id: chatId, message_id: editId, text, parse_mode: 'HTML', reply_markup: markup });
  else await tg(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', reply_markup: markup });
}

// ---------- doctor lead notifications ----------

function leadButtons(leadId: string) {
  return {
    inline_keyboard: [[
      { text: 'اتصلت بيه', callback_data: `l:${leadId}:called` },
      { text: 'اتحجز', callback_data: `l:${leadId}:booked` },
      { text: 'ملغي', callback_data: `l:${leadId}:cancelled` },
    ]],
  };
}

export interface LeadMsg { id: string; name: string; phone: string; email?: string; interest?: string; via?: string; note?: string; status: string; }

function leadText(site: { slug: string; name: string }, l: LeadMsg): string {
  const lines = [
    `<b>حجز جديد</b> · ${esc(site.name || site.slug)}`,
    '',
    `👤 ${esc(l.name)}`,
    `📞 <code>${esc(l.phone)}</code>`,
  ];
  if (l.email) lines.push(`✉️ ${esc(l.email)}`);
  if (l.interest) lines.push(`🦷 ${esc(l.interest)}`);
  if (l.via) lines.push(`🕒 ${esc(l.via)}`);
  if (l.note) lines.push(`📝 ${esc(l.note)}`);
  lines.push('', `الحالة: <b>${STATUS_LABEL[l.status] || l.status}</b>`);
  return lines.join('\n');
}

export async function notifyLead(env: Env, site: SiteRow, l: LeadMsg): Promise<void> {
  if (!site.tg_chat_id || !env.TG_BOT_TOKEN) return;
  let notify: any = {};
  try { notify = JSON.parse(site.notify); } catch { /* defaults */ }
  if (notify.telegram === false || notify.events?.lead === false) return;
  let name = '';
  try { name = JSON.parse(site.config)?.clinic?.name || ''; } catch { /* ignore */ }
  const r = await tg(env, 'sendMessage', {
    chat_id: site.tg_chat_id,
    text: leadText({ slug: site.slug, name }, l),
    parse_mode: 'HTML',
    reply_markup: leadButtons(l.id),
  });
  const mid = r?.result?.message_id;
  if (mid) await env.DB.prepare('UPDATE leads SET tg_message_id = ? WHERE id = ?').bind(String(mid), l.id).run();
}

export async function sendText(env: Env, chatId: string, text: string, extra: Record<string, unknown> = {}): Promise<TgResult> {
  return tg(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra });
}

// ---------- webhook ----------

async function rememberUser(env: Env, from: any, chatId: string): Promise<void> {
  const t = now();
  await env.DB.prepare(
    `INSERT INTO tg_users (chat_id, username, first_name, started_at, last_seen, blocked) VALUES (?, ?, ?, ?, ?, 0)
     ON CONFLICT (chat_id) DO UPDATE SET username = excluded.username, first_name = excluded.first_name, last_seen = excluded.last_seen, blocked = 0`
  ).bind(chatId, from?.username ?? null, String(from?.first_name || '').slice(0, 64), t, t).run();
}

async function welcome(env: Env, chatId: string, firstName: string) {
  const tpl = await getSetting<string>(env, 'tg_welcome', DEFAULT_WELCOME);
  await sendText(env, chatId, esc(tpl).replace(/\{name\}/g, esc(firstName || '')));
}

async function onChannelPost(env: Env, post: any): Promise<void> {
  const ch = await getChannel(env);
  if (!isOurChannel(ch, post.chat)) return;
  const id = String(post.chat.id);
  if (ch.id !== id || ch.title !== post.chat.title || (post.chat.username || '') !== (ch.username || '')) {
    await putSetting(env, 'tg_channel', { username: post.chat.username || '', id, title: post.chat.title || ch.title });
  }
  await indexPost(env, id, post.message_id, post);
}

async function onPrivateMessage(env: Env, msg: any, chatId: string): Promise<void> {
  const text = String(msg.text || '').trim();
  const admins = await adminChats(env);
  const isAdminChat = admins.includes(chatId);

  // An admin forwarding a channel post indexes it (that's how old posts get in).
  const fo = msg.forward_origin;
  if (fo?.type === 'channel' && fo.chat) {
    const ch = await getChannel(env);
    if (!isAdminChat) return void sendText(env, chatId, 'ابعتلي اسم المحاضرة اللي بتدور عليها وأنا أجيبهالك 🔎');
    if (!isOurChannel(ch, fo.chat)) return void sendText(env, chatId, 'المنشور ده مش من قناة المكتبة.');
    if (!ch.id) await putSetting(env, 'tg_channel', { username: fo.chat.username || ch.username, id: String(fo.chat.id), title: fo.chat.title });
    const ok = await indexPost(env, String(fo.chat.id), fo.message_id, msg);
    return void sendText(env, chatId, ok ? `اتضاف للبحث ✓ (#${fo.message_id})` : 'المنشور ده مفيهوش كلام أتدور بيه.');
  }

  if (!text) return void sendText(env, chatId, 'ابعتلي اسم المحاضرة اللي بتدور عليها وأنا أجيبهالك 🔎');

  if (/^\/(start|help)(@\w+)?$/i.test(text)) return welcome(env, chatId, msg.from?.first_name || '');
  if (/^\/latest(@\w+)?$/i.test(text)) return sendLatest(env, chatId, 0);
  const sm = /^\/(?:search|s)(?:@\w+)?(?:\s+([\s\S]+))?$/i.exec(text);
  if (sm) {
    if (!sm[1]?.trim()) return void sendText(env, chatId, 'اكتب الكلمة بعد الأمر، مثلًا:\n<code>/search endo</code>\nأو ابعت الكلمة على طول من غير أمر.');
    return runSearch(env, chatId, sm[1]);
  }
  if (/^\/stats(@\w+)?$/i.test(text) && isAdminChat) {
    const q = async (s: string) => (await env.DB.prepare(s).first<{ n: number }>())?.n ?? 0;
    return void sendText(env, chatId, [
      '<b>BondX · إحصائيات</b>',
      `👥 مستخدمين البوت: ${await q('SELECT COUNT(*) AS n FROM tg_users WHERE blocked = 0')}`,
      `📚 منشورات متفهرسة: ${await q('SELECT COUNT(*) AS n FROM channel_posts')}`,
      `🦷 مواقع منشورة: ${await q("SELECT COUNT(*) AS n FROM sites WHERE status = 'live'")}`,
      `📅 حجوزات آخر 24 ساعة: ${await env.DB.prepare('SELECT COUNT(*) AS n FROM leads WHERE created_at >= ?').bind(now() - 86400000).first<{ n: number }>().then(r => r?.n ?? 0)}`,
    ].join('\n'));
  }
  if (text.startsWith('/')) return welcome(env, chatId, msg.from?.first_name || '');
  return runSearch(env, chatId, text);
}

async function runSearch(env: Env, chatId: string, q: string) {
  const query = q.trim().slice(0, 100);
  await env.DB.prepare('UPDATE tg_users SET last_query = ? WHERE chat_id = ?').bind(query, chatId).run();
  await sendSearch(env, chatId, query, 0);
}

export async function handleWebhook(env: Env, req: Request): Promise<Response> {
  const secret = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!env.TG_WEBHOOK_SECRET || !safeEqual(secret, env.TG_WEBHOOK_SECRET)) return new Response('forbidden', { status: 403 });
  const u = await req.json<any>().catch(() => null);
  if (!u) return json({ ok: true });

  const post = u.channel_post || u.edited_channel_post;
  if (post) { await onChannelPost(env, post); return json({ ok: true }); }

  // The user blocked / unblocked the bot.
  const mcm = u.my_chat_member;
  if (mcm?.chat?.type === 'private') {
    const blocked = ['kicked', 'left'].includes(mcm.new_chat_member?.status) ? 1 : 0;
    await env.DB.prepare('UPDATE tg_users SET blocked = ? WHERE chat_id = ?').bind(blocked, String(mcm.chat.id)).run();
    return json({ ok: true });
  }

  const msg = u.message;
  if (msg?.chat?.id) {
    const chatId = String(msg.chat.id);
    const text = String(msg.text || '');
    const isPrivate = msg.chat.type === 'private';
    if (isPrivate) await rememberUser(env, msg.from, chatId);

    // /start adm_<token>: link this chat as a BondX admin chat (token made in the admin panel).
    const am = /^\/start(?:@\w+)?\s+adm_([A-Za-z0-9_-]{16,64})$/.exec(text);
    if (am && isPrivate) {
      const link = await getSetting<{ token: string; exp: number } | null>(env, 'tg_admin_link', null);
      if (link && link.exp > now() && safeEqual(link.token, am[1])) {
        const admins = await adminChats(env);
        if (!admins.includes(chatId)) admins.push(chatId);
        await putSetting(env, 'tg_admins', admins.slice(-10));
        await env.DB.prepare("DELETE FROM settings WHERE key = 'tg_admin_link'").run();
        await sendText(env, chatId, 'تمام ✓ الشات ده بقى شات أدمن BondX.\n\n• أي منشور تعمله forward من القناة هنا هيتضاف للبحث.\n• /stats الإحصائيات.\n• الرسايل الجماعية بتتبعت من لوحة الأدمن.');
      } else {
        await sendText(env, chatId, 'الرابط ده انتهى. اعمل رابط جديد من لوحة الأدمن.');
      }
      return json({ ok: true });
    }

    // /start <token>: link a doctor's site.
    const m = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{10,64})$/.exec(text);
    if (m) {
      const site = await env.DB.prepare('SELECT id, slug, config FROM sites WHERE tg_link_token = ?').bind(m[1]).first<{ id: string; slug: string; config: string }>();
      if (!site) {
        await sendText(env, chatId, 'الرابط ده انتهى أو مش صحيح. افتح لوحة التحكم واضغط "اربط تليجرام" تاني.');
      } else {
        await env.DB.prepare('UPDATE sites SET tg_chat_id = ?, tg_link_token = NULL, updated_at = ? WHERE id = ?').bind(chatId, now(), site.id).run();
        let name = site.slug;
        try { name = JSON.parse(site.config)?.clinic?.name || site.slug; } catch { /* ignore */ }
        await sendText(env, chatId, `تمام! اتربط تليجرام بموقع <b>${esc(name)}</b>.\nأي حجز جديد هيوصلك هنا، وتقدر تغيّر حالته من الزراير.\n\nعلشان توقف الإشعارات ابعت /stop`);
      }
      return json({ ok: true });
    }
    if (/^\/stop(@\w+)?$/.test(text)) {
      const r = await env.DB.prepare('UPDATE sites SET tg_chat_id = NULL, updated_at = ? WHERE tg_chat_id = ?').bind(now(), chatId).run();
      await sendText(env, chatId, r.meta.changes ? 'وقفنا إشعارات الحجوزات هنا. تقدر تربط تاني من لوحة التحكم.' : 'مفيش عيادة مربوطة بالشات ده.');
      return json({ ok: true });
    }
    if (isPrivate) await onPrivateMessage(env, msg, chatId);
    return json({ ok: true });
  }

  const cq = u.callback_query;
  if (cq?.data && cq.message?.chat?.id) {
    const chatId = String(cq.message.chat.id);
    let answer: string | undefined;

    const dm = /^p:(\d{1,9})$/.exec(cq.data);
    if (dm) {
      answer = await deliverPost(env, chatId, Number(dm[1]));
      await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: answer });
      return json({ ok: true });
    }

    const pm = /^([st]):(\d{1,5})$/.exec(cq.data);
    if (pm) {
      const offset = Number(pm[2]);
      if (pm[1] === 't') await sendLatest(env, chatId, offset, cq.message.message_id);
      else {
        const row = await env.DB.prepare('SELECT last_query FROM tg_users WHERE chat_id = ?').bind(chatId).first<{ last_query: string | null }>();
        if (row?.last_query) await sendSearch(env, chatId, row.last_query, offset, cq.message.message_id);
        else answer = 'ابعت الكلمة تاني';
      }
      await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: answer });
      return json({ ok: true });
    }

    const m = /^l:([A-Za-z0-9_-]+):(called|booked|cancelled)$/.exec(cq.data);
    answer = 'مش متاح';
    if (m) {
      // Only the chat linked to the lead's site may change its status.
      const lead = await env.DB.prepare(
        'SELECT l.*, s.slug, s.config, s.tg_chat_id FROM leads l JOIN sites s ON s.id = l.site_id WHERE l.id = ?'
      ).bind(m[1]).first<any>();
      if (lead && lead.tg_chat_id === chatId) {
        await env.DB.prepare('UPDATE leads SET status = ?, updated_at = ? WHERE id = ?').bind(m[2], now(), m[1]).run();
        answer = `اتغيرت لـ ${STATUS_LABEL[m[2]]}`;
        let name = lead.slug;
        try { name = JSON.parse(lead.config)?.clinic?.name || lead.slug; } catch { /* ignore */ }
        await tg(env, 'editMessageText', {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: leadText({ slug: lead.slug, name }, { ...lead, status: m[2] }),
          parse_mode: 'HTML',
          reply_markup: leadButtons(m[1]),
        });
      }
    }
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: answer });
  }
  return json({ ok: true });
}

// ---------- admin panel actions ----------

export async function newAdminLink(env: Env): Promise<string | null> {
  const bot = await botUsername(env);
  if (!bot) return null;
  const token = randomId(18);
  await putSetting(env, 'tg_admin_link', { token, exp: now() + 30 * 60 * 1000 });
  return `https://t.me/${bot}?start=adm_${token}`;
}

export type BroadcastTarget = 'users' | 'doctors' | 'channel' | 'test';

interface BroadcastBody { text: string; button?: { text: string; url: string } | null; html?: boolean }

function broadcastPayload(b: BroadcastBody) {
  const p: Record<string, unknown> = { text: b.text, link_preview_options: { is_disabled: false } };
  if (b.html) p.parse_mode = 'HTML';
  if (b.button?.text && b.button.url) p.reply_markup = { inline_keyboard: [[{ text: b.button.text, url: b.button.url }]] };
  return p;
}

/** Sends the next small batch of a broadcast (the admin page calls this in a loop). */
export async function broadcastStep(env: Env, id: string): Promise<any> {
  const b = await env.DB.prepare('SELECT * FROM tg_broadcasts WHERE id = ?').bind(id).first<any>();
  if (!b) return null;
  if (b.done) return b;
  const sql = b.target === 'doctors'
    ? "SELECT DISTINCT tg_chat_id AS chat_id FROM sites WHERE tg_chat_id IS NOT NULL AND tg_chat_id > ? ORDER BY tg_chat_id LIMIT 25"
    : 'SELECT chat_id FROM tg_users WHERE blocked = 0 AND chat_id > ? ORDER BY chat_id LIMIT 25';
  const rows = (await env.DB.prepare(sql).bind(b.cursor).all<{ chat_id: string }>()).results;
  const payload = broadcastPayload({ text: b.text, button: b.button ? JSON.parse(b.button) : null, html: !!b.html });
  let sent = 0, failed = 0, wait = 0;
  let cursor = b.cursor as string;
  for (const r of rows) {
    const res = await tg(env, 'sendMessage', { chat_id: r.chat_id, ...payload });
    if (res.ok) sent++;
    else if (res.error_code === 429) { wait = res.parameters?.retry_after ?? 5; break; }
    else {
      failed++;
      if (res.error_code === 403) await env.DB.prepare('UPDATE tg_users SET blocked = 1 WHERE chat_id = ?').bind(r.chat_id).run();
    }
    cursor = r.chat_id;
  }
  const done = !wait && rows.length < 25 ? 1 : 0;
  await env.DB.prepare('UPDATE tg_broadcasts SET cursor = ?, sent = sent + ?, failed = failed + ?, done = ? WHERE id = ?').bind(cursor, sent, failed, done, id).run();
  return { ...(await env.DB.prepare('SELECT * FROM tg_broadcasts WHERE id = ?').bind(id).first<any>()), wait };
}

export async function startBroadcast(env: Env, by: string, target: BroadcastTarget, body: BroadcastBody): Promise<any> {
  const payload = broadcastPayload(body);
  if (target === 'test') {
    const admins = await adminChats(env);
    if (!admins.length) return { ok: false, message: 'اربط شات الأدمن الأول علشان التجربة توصلك.' };
    const results = await Promise.all(admins.map(a => tg(env, 'sendMessage', { chat_id: a, ...payload })));
    const bad = results.find(r => !r.ok);
    return bad ? { ok: false, message: bad.description } : { ok: true, sent: results.length, done: 1 };
  }
  if (target === 'channel') {
    const ch = await getChannel(env);
    const r = await tg(env, 'sendMessage', { chat_id: channelRef(ch), ...payload });
    if (!r.ok) return { ok: false, message: r.description };
    if (r.result) await indexPost(env, String(r.result.chat.id), r.result.message_id, r.result);
    return { ok: true, sent: 1, done: 1, link: postLink(ch, r.result.message_id) };
  }
  const total = target === 'doctors'
    ? await env.DB.prepare('SELECT COUNT(DISTINCT tg_chat_id) AS n FROM sites WHERE tg_chat_id IS NOT NULL').first<{ n: number }>()
    : await env.DB.prepare('SELECT COUNT(*) AS n FROM tg_users WHERE blocked = 0').first<{ n: number }>();
  const id = randomId(9);
  await env.DB.prepare('INSERT INTO tg_broadcasts (id, target, text, button, html, total, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, target, body.text, body.button ? JSON.stringify(body.button) : null, body.html ? 1 : 0, total?.n ?? 0, by, now()).run();
  return { ok: true, id, total: total?.n ?? 0 };
}

/**
 * Indexes older channel posts: each id is forwarded to an admin chat (silently),
 * read, then the copies are deleted. Bots can't read channel history any other way.
 */
export async function backfillStep(env: Env, from: number, to: number): Promise<any> {
  const admins = await adminChats(env);
  if (!admins.length) return { ok: false, message: 'اربط شات الأدمن الأول (الزرار اللي فوق).' };
  const ch = await getChannel(env);
  const sink = admins[0];
  const end = Math.min(to, from + 15);
  let indexed = 0, wait = 0, next = from;
  const junk: number[] = [];
  for (let id = from; id <= end; id++) {
    const r = await tg(env, 'forwardMessage', { chat_id: sink, from_chat_id: channelRef(ch), message_id: id, disable_notification: true });
    if (r.error_code === 429) { wait = r.parameters?.retry_after ?? 5; break; }
    if (r.ok && r.result) {
      junk.push(r.result.message_id);
      const origin = r.result.forward_origin;
      const chatId = String(origin?.chat?.id || ch.id || '');
      if (chatId) {
        if (!ch.id) { ch.id = chatId; await putSetting(env, 'tg_channel', { username: origin?.chat?.username || ch.username, id: chatId, title: origin?.chat?.title }); }
        if (await indexPost(env, chatId, id, r.result)) indexed++;
      }
    } else if (r.description && /chat not found|bot is not a member|CHAT_ADMIN_REQUIRED|have no rights/i.test(r.description)) {
      return { ok: false, message: 'البوت مش قادر يقرا القناة: ' + r.description };
    }
    next = id + 1;
  }
  if (junk.length) await tg(env, 'deleteMessages', { chat_id: sink, message_ids: junk });
  return { ok: true, indexed, next, done: next > to, wait };
}
