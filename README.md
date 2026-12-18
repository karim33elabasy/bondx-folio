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
- The production Worker (API, editor, public sites, admin, Telegram bot) is added next

## Lab

```bash
cd lab && npx wrangler deploy
```
