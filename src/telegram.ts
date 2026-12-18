// One BondX Telegram bot for every site. Doctors link with t.me/<bot>?start=<token>.
import type { Env, SiteRow } from './env';
import { esc, getSetting, json, now, putSetting, safeEqual } from './util';

const STATUS_LABEL: Record<string, string> = { new: 'جديد', called: 'اتصلت بيه', booked: 'اتحجز', cancelled: 'ملغي' };

async function tg(env: Env, method: string, body: unknown): Promise<any> {
  if (!env.TG_BOT_TOKEN) return null;
  const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json().catch(() => null);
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
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true,
  });
  await env.DB.prepare("DELETE FROM settings WHERE key = 'tg_bot_username'").run();
  const name = await botUsername(env);
  await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'ربط العيادة' }, { command: 'stop', description: 'وقف الإشعارات' }] });
  return { ok: !!r?.ok, detail: { setWebhook: r, bot: name } };
}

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

export async function sendText(env: Env, chatId: string, text: string): Promise<void> {
  await tg(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML' });
}

export async function handleWebhook(env: Env, req: Request): Promise<Response> {
  const secret = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!env.TG_WEBHOOK_SECRET || !safeEqual(secret, env.TG_WEBHOOK_SECRET)) return new Response('forbidden', { status: 403 });
  const u = await req.json<any>().catch(() => null);
  if (!u) return json({ ok: true });

  const msg = u.message;
  if (msg?.text && msg.chat?.id) {
    const chatId = String(msg.chat.id);
    const m = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{10,64})/.exec(msg.text);
    if (m) {
      const site = await env.DB.prepare('SELECT id, slug, config FROM sites WHERE tg_link_token = ?').bind(m[1]).first<{ id: string; slug: string; config: string }>();
      if (!site) {
        await sendText(env, chatId, 'الرابط ده انتهى أو مش صحيح. افتح لوحة التحكم واضغط "اربط تليجرام" تاني.');
      } else {
        await env.DB.prepare('UPDATE sites SET tg_chat_id = ?, tg_link_token = NULL, updated_at = ? WHERE id = ?').bind(chatId, now(), site.id).run();
        let name = site.slug;
        try { name = JSON.parse(site.config)?.clinic?.name || site.slug; } catch { /* ignore */ }
        await sendText(env, chatId, `تمام! اتربط تليجرام بموقع <b>${esc(name)}</b>.\nأي حجز جديد هيوصلك هنا، وتقدر تغيّر حالته من الزراير.`);
      }
    } else if (/^\/stop/.test(msg.text)) {
      await env.DB.prepare('UPDATE sites SET tg_chat_id = NULL, updated_at = ? WHERE tg_chat_id = ?').bind(now(), chatId).run();
      await sendText(env, chatId, 'وقفنا الإشعارات هنا. تقدر تربط تاني من لوحة التحكم.');
    } else if (/^\/start/.test(msg.text)) {
      await sendText(env, chatId, 'أهلًا! علشان تربط عيادتك، افتح لوحة التحكم في BondX واضغط "اربط تليجرام".');
    }
    return json({ ok: true });
  }

  const cq = u.callback_query;
  if (cq?.data && cq.message?.chat?.id) {
    const chatId = String(cq.message.chat.id);
    const m = /^l:([A-Za-z0-9_-]+):(called|booked|cancelled)$/.exec(cq.data);
    let answer = 'مش متاح';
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
