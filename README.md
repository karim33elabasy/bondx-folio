# BondX Folio

Free scroll-video websites for dental clinics, built and hosted on Cloudflare.

- Doctor sites: `dr-name.bondxtech.net`
- Short QR links for post-visit instructions: `dr-name.bondxtech.net/q/extraction`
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
