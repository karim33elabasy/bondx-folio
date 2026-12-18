# BondX Folio: Phase 1 spec

The full set of decisions for the first production version. Secrets are never written here; see "Secrets" below.

## Product

A free website builder for dentists. A doctor uploads a clinic video and gets a site where the video plays as you scroll. BondX uses it as a lead magnet. Arabic RTL first; English supported.

- Editor and dashboard: `app.bondxtech.net`
- Doctor sites: `<slug>.bondxtech.net` (for example `dr-ahmed.bondxtech.net`)
- Short links to post-visit instructions: `<slug>.bondxtech.net/q/<id>` (for example `/q/extraction`)
- Every site has a "Made with BondX" footer linking to `https://bondxtech.com`
- Marketing sender: `hello@bondxtech.net`, kept apart from `admin@bondxtech.com`. Replies go to `contact@bondxtech.com`.
- The product never uses an Anthropic API key. Templates are built by hand through chat with Claude Code.

## Doctor flow

1. **Start page** (`app.bondxtech.net`):
   - A big "ارفع فيديو عيادتك" button.
   - Under it, "أو ابدأ بتصميم جاهز" with a gallery of template thumbnails.
2. Both paths open the same editor.
   - Uploading a video applies the first template with demo data.
   - Picking a template uses its default video, which the doctor can replace.
3. **Editor:**
   - The live site is always visible, with the video full screen.
   - The panel opens from a pencil icon added to the side rail, and closes when the doctor scrolls. On mobile it is a bottom sheet.
   - Tabs:
     - **البيانات:** clinic name, phone, logo, address. Only name and phone are required.
     - **الشكل:** template, palette, video, scroll speed, quality.
     - **السكشنز:** toggle and drag-reorder hero, about the doctor and team, services and prices, before/after slider, portfolio gallery by treatment, testimonials, FAQ, hours and map, booking form.
     - **التعليمات:** post-visit instructions (below).
4. **"انشر موقعي":**
   - Sign-up happens only at this step: Google first, email (magic link) second.
   - The draft is saved in IndexedDB so it survives the OAuth redirect.
   - The doctor picks a subdomain, then publishes.
5. **"موقعك جاهز" screen:** the link, a QR code, a WhatsApp share, and an optional "connect Telegram".
6. Later edits happen at `app.bondxtech.net` after signing in.

## Side rail

- Keep the existing rail from `lab/` with the About and Services sheets.
- Add an Instructions icon when the doctor makes instructions public.
- Add a pencil icon in edit mode.

## Templates

- Admin-made video-site designs, each with a default video.
- They control the look only, so they are interchangeable without losing data.
- Phase 1 ships 1 template: the current clinic design in `lab/index-ar.html`.
- Until the template video arrives, use an animated gradient fallback.
- The promo video for the start page is a settings key, set later.

## Logo and palettes

- The logo is PNG or SVG. It appears in the header, the footer and the favicon.
- The editor suggests a palette from the logo's colors.
- A custom accent is allowed, with a contrast check that warns when WCAG contrast is below 3.

| Palette | Background | Accent |
|---|---|---|
| Midnight Violet | #0B0E1A | #7C5CFF |
| Emerald Noir | #06140F | #10D9A0 |
| Bordeaux Gold | #1A0A10 | #D4A94F |
| Cobalt Bold | #0A1638 | #3D7BFF |
| Coral Light | #FFF6F1 | #FF5A47 |
| Teal Ink | #062A30 | #2DE0C8 |

## Before/after and portfolio

- No consent checkbox and no blur tool; the doctor already handles patient privacy.
- Images are compressed in the browser before upload (about 300KB each).
- The before/after slider is a range input that clips one image over the other.

## Post-visit instructions

- Ready-made texts in Arabic and English for extraction, filling, implant, whitening, braces and root canal. The doctor can edit them and add new ones.
- Each has its own page at `/q/<id>` with call and WhatsApp buttons.
- QR code offered three ways: large on screen, as a printable card with the logo, and as a WhatsApp share.
- The doctor chooses per site: public (listed on the rail) or QR-only.

## Leads

- Booking form validation: name at least 2 characters; phone matches `/^\+?\d{8,15}$/`. Honeypot field and per-IP rate limit.
- Saved to D1 with status `new`, `called`, `booked` or `cancelled`.
- Sent through one BondX Telegram bot.
  - The doctor links Telegram from a deep link `t.me/<bot>?start=<token>`; `/start <token>` stores the chat id on the site.
  - Each lead message has inline buttons "اتصلت بيه", "اتحجز", "ملغي" that update the status.
- Email is the fallback, and works only when a `send_email` binding exists (it needs Workers Paid to send to unverified addresses). Build it optional and off.
- Notification settings: Telegram on/off, email on/off, which events, connect/disconnect.

## Limits

Defaults, editable in admin globally and per site:

| Item | Limit |
|---|---|
| Instructions | 20 |
| Before/after cases | 15 |
| Portfolio images | 30 |
| Videos | 1, at most 360 frames |
| Image size | about 300KB |
| Total storage per site | 50MB |

- The doctor sees a usage bar.
- At a limit the message is "عايز مساحة أكتر؟ كلم BondX". Pressing it creates a BondX lead.
- Limits are enforced on the server, not only in the UI.

## Start page "wow" section

At the bottom of `app.bondxtech.net`:
- Headline: "موقع عيادتك بفيديو بالسكرول، في 5 دقايق، ببلاش"
- A build video and 3 steps
- Feature cards and a phone mockup
- CTA "ابدأ موقعك دلوقتي" with "مش محتاج كارت بنك"
- The dashboard has an upsell to BondX services.

## Admin panel

At `app.bondxtech.net/admin`, allowed for emails in `ADMIN_EMAILS`:
- Stats: sites, leads, visits.
- Sites: open, disable, per-site limit overrides, delete.
- Global limits and settings.
- BondX leads (from the "more space" button).
- Templates.
- Telegram webhook setup button.

## Architecture

- **Cloudflare account:** `ceab52fbece823d4c26453f1246e5d69`. Zone `bondxtech.net`: `ef105c895d0c2441096a0fef27d3955f`.
- **One Worker** written in TypeScript, with static assets in `public/` (binding `ASSETS`, `run_worker_first`).
- **D1** binding `DB`, database name `bondx`.
- **Media:** R2 binding `MEDIA` if R2 is enabled, otherwise KV binding `MEDIA_KV` (values up to 25MiB). R2 is not enabled on the account today, so code both behind one `store.ts` interface.
- **Hosts:**
  - `app.bondxtech.net` is a Worker custom domain.
  - Until a proxied wildcard `*` DNS record exists, sites are served at `app.bondxtech.net/s/<slug>`.
  - Once it exists, the route `*.bondxtech.net/*` serves them by host.
  - Reserved slugs: `app`, `admin`, `www`, `media`, `mail`, `api`, `notify`.
- **Vars:**
  - `GOOGLE_CLIENT_ID=346572308724-1n108tje34f39113j7v8pikuj2p231c8.apps.googleusercontent.com`
  - `ADMIN_EMAILS`
  - `APP_HOST=app.bondxtech.net`
  - `ROOT_DOMAIN=bondxtech.net`
- **Secrets:** `GOOGLE_CLIENT_SECRET`, `TG_BOT_TOKEN`, `TG_WEBHOOK_SECRET`.
- **D1 tables:**
  - `users`, `sessions`, `magic_links`
  - `sites`: slug, config JSON, limits, `tg_chat_id`, `tg_link_token`, notify settings, status
  - `media`, `leads`, `visits`, `settings`, `templates`
- **`src/`:**
  - `index.ts`: router
  - `auth.ts`: hand-written Google OAuth code flow with a state cookie. The session cookie `bx_s` is HttpOnly, Secure and SameSite=Lax.
  - `api.ts`
  - `render.ts`: injects config, SEO tags and Dentist JSON-LD
  - `telegram.ts`: `/tg/webhook`, checked against `TG_WEBHOOK_SECRET`
  - `store.ts`
  - `qr.ts`: SVG QR codes using the npm package `qrcode-generator`
  - `defaults.ts`: palettes, instruction texts, limits
- **Google redirect URIs:**
  - `https://app.bondxtech.net/api/auth/callback/google`
  - `http://localhost:8787/api/auth/callback/google`
- **Map:** Google Maps embed via `https://www.google.com/maps?q=<address>&output=embed` (no key).
- **FAQ:** `details` elements.

## Video format

- The browser samples the uploaded video into JPEG frames:
  - About 1280px on the long edge, quality 0.72.
  - About 240 frames by default, 360 at most.
- Frames are packed into segments of about 3 to 4MB, each laid out as `[u32 header length][JSON {frames:[lengths]}][JPEG bytes...]`.
- The manifest is `{w, h, dur, count, segments:[{url, from, count}]}`.
- The player loads segments progressively, decodes with `createImageBitmap`, and keeps an LRU cache (evicting the frames furthest from the current one).
- Reuse the lab player in `lab/index-ar.html`:
  - rAF easing `k = 1 - (1 - smFactor)^(dt/16.67)`
  - Prefetch ahead in the scroll direction
  - Fit modes:
    - Auto uses fill when the aspect ratio is between 0.72 and 1.4, otherwise whole.
    - Whole draws a blurred backdrop.
  - Captions fade with smoothstep.

## Design

- Dark, bold and chic.
- Fonts: Alexandria for headings, IBM Plex Sans Arabic for body text.
- Lab CSS variables: `--bg #0A1237`, `--panel #111B47`, `--ink #EEF1FF`, `--mute #A9B2D6`, `--accent #7658F5`, `--cyan #22B8D6`.
- Must work on every screen size, phone first.

## Later phases

- **Phase 2:**
  - Template library, admin extras, separate pages.
  - Lifecycle:
    - Unused assets deleted after 14 days.
    - A site is deactivated after about 1 month with no real visits and no doctor login, with a warning 24h before.
    - A deactivated site is deleted after 90 days.
- **Phase 3:** email broadcasts (with unsubscribe) and analytics.

## Waiting on the owner

- [ ] Enable R2 (optional; KV works meanwhile).
- [ ] Add a proxied wildcard `*` DNS record on bondxtech.net pointing at the Worker.
- [ ] Create the Telegram bot with BotFather and provide the token.
- [ ] Send the template default video and the start page promo video.
- [ ] Add Google test users on the OAuth consent screen, or publish it.
- [ ] Optional: Workers Paid, so email can reach any address.

## Secrets

Secrets never go in git. Load them with `wrangler secret put`, and locally in `.dev.vars` (already in `.gitignore`).
