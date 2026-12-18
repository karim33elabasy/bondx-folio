# BondX Folio

Free scroll-video websites for dental clinics, built and hosted on Cloudflare.

- Doctor sites: `dr-name.bondxtech.net`
- Short QR links for post-visit instructions: `dr-name.bondxtech.net/q/extraction`
- Company site (about, contact, AR and EN): `bondxtech.net`
- Editor and dashboard: `app.bondxtech.net`
- Every site carries a "Made with BondX" footer linking to `bondxtech.com`
- Marketing email sender: `hello@bondxtech.net` (SPF, DKIM, DMARC), kept apart from `admin@bondxtech.com`

## Layout

- `SPEC.md` the full Phase 1 spec
- `lab/` the original scroll-video prototype (English and Arabic RTL), deployed as a test Worker
- `src/` the production Worker (router, Google OAuth, API, rendering, Telegram bot, media store)
- `public/` the start page, editor, dashboard, admin and the clinic template (`public/t/`)
- `migrations/` the D1 schema
- `DEPLOY.md` how to redeploy

## Lab

```bash
cd lab && npx wrangler deploy
```

## Page builder

The editor has a block builder on top of the template sections.

- **Free sections** (`kind: "custom"`) hold items: heading, text, image, button, divider, spacer, YouTube video, quote, card. Doctors drag items from the palette onto the page (dropping between two sections makes a new one). Tapping anything on the page selects it and the panel shows its own settings (size, alignment, shape, link ...); a second tap edits its text in place. Code: `public/js/builder.js`, rendered by `customHtml` in `public/js/site.js`.
- **Extra pages** live in `config.pages` and are served at `/p/<slug>` on the site. They hold free sections only and each one has its own button in the side rail. The home page keeps the scroll video.
- **Phone sheet**: drag its handle to set its height (remembered per device); pull it down to close.
- **Preview** buttons in the editor top bar show the draft in a phone frame (390×844) or a desktop frame (1366×820).

## Limits

Defaults are in `src/defaults.ts` (`DEFAULT_LIMITS`). The admin can change them for everyone (Settings) or per clinic (Sites table, including storage in MB). The server enforces all of them in `src/sites.ts`:

| Limit | Default | Meaning |
|---|---|---|
| `pages` | 3 | extra pages per site |
| `sections` | 8 | free sections per page |
| `items` | 12 | items per free section |
| `storageMB` | 50 | uploaded media per site |
