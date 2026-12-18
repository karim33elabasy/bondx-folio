# Deploying BondX Folio

One Worker (`bondx-folio`) serves the app at `app.bondxtech.net` and every doctor site at `<slug>.bondxtech.net`.
No secret values are written here or anywhere in git.

## What exists on Cloudflare

| Thing | Name / value |
|---|---|
| Account | `ceab52fbece823d4c26453f1246e5d69` |
| Zone `bondxtech.net` | `ef105c895d0c2441096a0fef27d3955f` |
| Worker | `bondx-folio` |
| D1 database | `bondx` (`bec1ce04-096f-419e-8aa4-fca0dc27c74c`), binding `DB` |
| KV namespace | `bondx-media` (`300a589428514813a56fdabc31cde66d`), binding `MEDIA_KV` |
| Custom domain | `app.bondxtech.net` |
| Route | `*.bondxtech.net/*` (sites by host, `SITE_MODE=host`) |
| DNS | proxied `AAAA * -> 100::` (mail records MX, SPF, DKIM, DMARC are untouched) |

R2 is not enabled on the account, so media lives in KV. See "Switch to R2" below.

## One-time setup on a new machine

```bash
npm ci
```

```bash
export CLOUDFLARE_API_TOKEN=<token with Workers, D1, KV and DNS edit>
export CLOUDFLARE_ACCOUNT_ID=ceab52fbece823d4c26453f1246e5d69
```

## Redeploy

```bash
npm run typecheck
```

```bash
npx wrangler d1 migrations apply bondx --remote
```

```bash
npx wrangler deploy
```

## Secrets

Set each one once (the value is typed at the prompt, never saved in git):

```bash
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

```bash
npx wrangler secret put TG_WEBHOOK_SECRET
```

```bash
npx wrangler secret put ADMIN_EMAILS
```

```bash
npx wrangler secret put TG_BOT_TOKEN
```

`ADMIN_EMAILS` is a comma separated list. It is a secret only to keep the addresses out of git.
After setting `TG_BOT_TOKEN`, open `https://app.bondxtech.net/admin`, tab تليجرام, and press "اظبط الـ webhook".

## Run locally

Create `.dev.vars` (it is in `.gitignore`) with `GOOGLE_CLIENT_SECRET`, `TG_WEBHOOK_SECRET`, `ADMIN_EMAILS` and optionally `TG_BOT_TOKEN`, then:

```bash
npm run migrate:local
```

```bash
npx wrangler dev
```

Open `http://localhost:8787`. Google sign-in locally uses `http://localhost:8787/api/auth/callback/google`.

## Switch to R2 later

1. Enable R2 in the dashboard, then create the bucket:

```bash
npx wrangler r2 bucket create bondx-media
```

2. Add to `wrangler.jsonc`: `"r2_buckets": [{ "binding": "MEDIA", "bucket_name": "bondx-media" }]` and deploy.
   New uploads go to R2 (`src/store.ts` prefers `MEDIA`). Files already in KV need copying before the KV binding is removed.

## Turn email on (optional)

Add a `send_email` binding named `SEND_EMAIL` in `wrangler.jsonc` and redeploy. Magic-link sign-in and lead emails switch on by themselves.
Sending to any address needs Workers Paid; without it only verified Email Routing addresses receive mail.
