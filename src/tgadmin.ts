// Admin panel endpoints for the Telegram bot and the library channel: /api/admin/tg/*
import type { Env, User } from './env';
import {
  BOT_COMMANDS, DEFAULT_CHANNEL, DEFAULT_WELCOME, adminChats, backfillStep, botUsername, broadcastStep, channelRef, getChannel,
  newAdminLink, setupWebhook, startBroadcast, tg, tgFile, tgForm, type BroadcastTarget,
} from './telegram';
import { appOrigin, err, getSetting, json, putSetting, readJson } from './util';

const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const MAX_PHOTO = 5 * 1024 * 1024;

async function readPhoto(req: Request): Promise<Blob | Response> {
  const type = (req.headers.get('content-type') || '').split(';')[0];
  if (!PHOTO_TYPES.includes(type)) return err(400, 'bad_type', 'الصورة لازم تكون JPG أو PNG.');
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_PHOTO) return err(413, 'too_big', 'الصورة لازم تكون أقل من 5MB.');
  return new Blob([buf], { type });
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);

export async function handleTgAdmin(env: Env, req: Request, url: URL, u: User, p: string): Promise<Response> {
  const m = req.method;
  if (!env.TG_BOT_TOKEN && p !== '/tg') return err(400, 'no_token', 'لسه مفيش TG_BOT_TOKEN.');

  // Overview: bot, webhook, audience, index, admins, channel.
  if (p === '/tg' && m === 'GET') {
    if (!env.TG_BOT_TOKEN) return json({ configured: false });
    const [me, wh, name, desc, short, cmds] = await Promise.all([
      tg(env, 'getMe', {}), tg(env, 'getWebhookInfo', {}), tg(env, 'getMyName', {}), tg(env, 'getMyDescription', {}),
      tg(env, 'getMyShortDescription', {}), tg(env, 'getMyCommands', {}),
    ]);
    const one = async (s: string) => (await env.DB.prepare(s).first<{ n: number }>())?.n ?? 0;
    const ch = await getChannel(env);
    return json({
      configured: true,
      bot: me.result ? { id: me.result.id, username: me.result.username, name: me.result.first_name } : null,
      error: me.ok ? null : me.description,
      webhook: { url: wh.result?.url || null, pending: wh.result?.pending_update_count ?? 0, lastError: wh.result?.last_error_message || null, updates: wh.result?.allowed_updates || [] },
      profile: { name: name.result?.name ?? '', description: desc.result?.description ?? '', short: short.result?.short_description ?? '', commands: cmds.result ?? [] },
      welcome: await getSetting<string>(env, 'tg_welcome', DEFAULT_WELCOME),
      protect: await getSetting<boolean>(env, 'tg_protect', false),
      defaultWelcome: DEFAULT_WELCOME,
      users: await one('SELECT COUNT(*) AS n FROM tg_users WHERE blocked = 0'),
      blocked: await one('SELECT COUNT(*) AS n FROM tg_users WHERE blocked = 1'),
      doctors: await one('SELECT COUNT(DISTINCT tg_chat_id) AS n FROM sites WHERE tg_chat_id IS NOT NULL'),
      posts: ch.id ? (await env.DB.prepare('SELECT COUNT(*) AS n, MAX(message_id) AS last FROM channel_posts WHERE chat_id = ?').bind(ch.id).first<{ n: number; last: number | null }>()) : { n: 0, last: null },
      admins: (await adminChats(env)).length,
      channel: ch,
    });
  }

  if ((p === '/tg/webhook' || p === '/telegram') && m === 'POST') {
    return json(await setupWebhook(env, appOrigin(env, url)));
  }

  if (p === '/tg/admin-link' && m === 'POST') {
    const link = await newAdminLink(env);
    return link ? json({ link }) : err(400, 'no_bot', 'مش قادر أوصل للبوت.');
  }
  if (p === '/tg/admins' && m === 'DELETE') {
    await putSetting(env, 'tg_admins', []);
    return json({ ok: true });
  }

  // Bot profile: name, descriptions, welcome message, commands.
  if (p === '/tg/bot' && m === 'PUT') {
    const b = await readJson<any>(req);
    const out: Record<string, unknown> = {};
    const name = clean(b?.name, 64), description = clean(b?.description, 512), short = clean(b?.short, 120), welcome = clean(b?.welcome, 2000);
    if (name !== undefined) out.name = await tg(env, 'setMyName', { name });
    if (description !== undefined) out.description = await tg(env, 'setMyDescription', { description });
    if (short !== undefined) out.short = await tg(env, 'setMyShortDescription', { short_description: short });
    if (welcome !== undefined) await putSetting(env, 'tg_welcome', welcome || DEFAULT_WELCOME);
    if (b && 'protect' in b) await putSetting(env, 'tg_protect', !!b.protect);
    out.commands = await tg(env, 'setMyCommands', { commands: BOT_COMMANDS });
    const bad = Object.values(out).find((r: any) => r && r.ok === false) as any;
    return json({ ok: !bad, message: bad?.description, detail: out });
  }
  if (p === '/tg/bot/photo' && m === 'POST') {
    const photo = await readPhoto(req);
    if (photo instanceof Response) return photo;
    const form = new FormData();
    form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://pic' }));
    form.append('pic', photo, 'bot.jpg');
    const r = await tgForm(env, 'setMyProfilePhoto', form);
    return json(r.ok ? { ok: true } : { ok: false, message: 'تليجرام مش بيسمح للبوت يغيّر صورته بنفسه. غيّرها من @BotFather بأمر /setuserpic.', detail: r.description });
  }

  // Library channel.
  if (p === '/tg/channel' && m === 'GET') {
    const ch = await getChannel(env);
    const ref = channelRef(ch);
    const [chat, count, me] = await Promise.all([tg(env, 'getChat', { chat_id: ref }), tg(env, 'getChatMemberCount', { chat_id: ref }), tg(env, 'getMe', {})]);
    const member = me.result ? await tg(env, 'getChatMember', { chat_id: ref, user_id: me.result.id }) : null;
    if (chat.ok && chat.result && (!ch.id || ch.title !== chat.result.title || (ch.username || '') !== (chat.result.username || ''))) {
      await putSetting(env, 'tg_channel', { username: chat.result.username || '', id: String(chat.result.id), title: chat.result.title });
    }
    const mm = member?.result;
    return json({
      ok: chat.ok,
      message: chat.ok ? null : chat.description,
      channel: chat.result ? {
        id: String(chat.result.id), title: chat.result.title, username: chat.result.username || null,
        description: chat.result.description || '', hasPhoto: !!chat.result.photo, members: count.result ?? null,
      } : null,
      rights: mm ? {
        status: mm.status,
        post: mm.status === 'creator' || !!mm.can_post_messages,
        edit: mm.status === 'creator' || !!mm.can_edit_messages,
        info: mm.status === 'creator' || !!mm.can_change_info,
      } : null,
    });
  }
  if (p === '/tg/channel/photo' && m === 'GET') {
    const chat = await tg(env, 'getChat', { chat_id: channelRef(await getChannel(env)) });
    const fid = chat.result?.photo?.big_file_id;
    const r = fid ? await tgFile(env, fid) : null;
    if (!r) return err(404, 'no_photo');
    return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') || 'image/jpeg', 'cache-control': 'private, max-age=300' } });
  }
  if (p === '/tg/channel' && m === 'PUT') {
    const b = await readJson<any>(req);
    const ch = await getChannel(env);
    const out: Record<string, any> = {};
    const username = clean(b?.username, 64);
    if (username !== undefined) {
      // A public @username, or the numeric id (-100…) of a private channel.
      const un = username.replace(/^@|^https?:\/\/t\.me\//i, '').replace(/\/.*$/, '');
      const isId = /^-100\d{5,15}$/.test(un);
      if (!isId && !/^[A-Za-z0-9_]{4,64}$/.test(un)) return err(400, 'bad_username', 'اكتب يوزرنيم القناة أو الـ ID بتاعها (بيبدأ بـ -100).');
      const chat = await tg(env, 'getChat', { chat_id: isId ? un : '@' + un });
      if (!chat.ok || chat.result?.type !== 'channel') return err(400, 'no_channel', 'مش لاقي القناة دي، اتأكد إن البوت أدمن فيها.');
      await putSetting(env, 'tg_channel', { username: chat.result.username || '', id: String(chat.result.id), title: chat.result.title });
      return json({ ok: true });
    }
    const title = clean(b?.title, 128), description = clean(b?.description, 255);
    if (title) out.title = await tg(env, 'setChatTitle', { chat_id: channelRef(ch), title });
    if (description !== undefined) out.description = await tg(env, 'setChatDescription', { chat_id: channelRef(ch), description });
    const bad = Object.values(out).find((r: any) => r && r.ok === false && !/not modified/i.test(r.description || '')) as any;
    return json({ ok: !bad, message: bad?.description });
  }
  if (p === '/tg/channel/photo' && m === 'POST') {
    const photo = await readPhoto(req);
    if (photo instanceof Response) return photo;
    const form = new FormData();
    form.append('chat_id', channelRef(await getChannel(env)));
    form.append('photo', photo, 'channel.jpg');
    const r = await tgForm(env, 'setChatPhoto', form);
    return json({ ok: r.ok, message: r.description });
  }
  if (p === '/tg/channel/reset' && m === 'POST') {
    await putSetting(env, 'tg_channel', { username: DEFAULT_CHANNEL });
    return json({ ok: true });
  }

  // Index older posts, a few at a time.
  if (p === '/tg/backfill' && m === 'POST') {
    const b = await readJson<any>(req);
    const from = Math.max(1, Math.floor(Number(b?.from) || 1));
    const to = Math.min(from + 20000, Math.floor(Number(b?.to) || 0));
    if (!to || to < from) return err(400, 'bad_range', 'اكتب رقم آخر منشور.');
    return json(await backfillStep(env, from, to));
  }

  // Broadcasts.
  if (p === '/tg/broadcasts' && m === 'GET') {
    const rows = await env.DB.prepare('SELECT id, target, substr(text, 1, 120) AS text, sent, failed, total, done, created_at FROM tg_broadcasts ORDER BY created_at DESC LIMIT 20').all();
    return json({ broadcasts: rows.results });
  }
  if (p === '/tg/broadcasts' && m === 'POST') {
    const b = await readJson<any>(req);
    const target = String(b?.target || '') as BroadcastTarget;
    if (!['users', 'doctors', 'channel', 'test'].includes(target)) return err(400, 'bad_target');
    const text = clean(b?.text, 4000);
    if (!text) return err(400, 'empty', 'اكتب الرسالة الأول.');
    let button: { text: string; url: string } | null = null;
    if (b?.button?.text && b?.button?.url) {
      const bt = clean(b.button.text, 40)!, bu = clean(b.button.url, 500)!;
      if (!/^https:\/\/[^\s"'<>]+$/.test(bu)) return err(400, 'bad_url', 'رابط الزرار لازم يبدأ بـ https://');
      button = { text: bt, url: bu };
    }
    return json(await startBroadcast(env, u.email, target, { text, button, html: !!b?.html }));
  }
  const bm = /^\/tg\/broadcasts\/([A-Za-z0-9_-]{6,32})\/step$/.exec(p);
  if (bm && m === 'POST') {
    const r = await broadcastStep(env, bm[1]);
    return r ? json(r) : err(404, 'not_found');
  }

  if (p === '/tg/bot-username' && m === 'GET') return json({ bot: await botUsername(env) });
  return err(404, 'not_found');
}
