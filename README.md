# Expense tracker

A personal expense tracker that runs on Android and iPhone as an installable web app (PWA), synced between phones through Cloudflare. Paste a bank SMS and it fills in the transaction for you.

## Features

- **Paste bank SMS** (Arabic or English, Arabic numerals too): amount, currency, merchant, type, card, date, time, day. Several messages at once; duplicates flagged.
- **Android share:** long-press an SMS → Share → *Expenses*.
- **Dashboard** with filters (date range incl. 27th→26th pay cycle, type, category, card, currency, merchant search).
- **Learns categories** per merchant.
- **Credit cards:** statement and due dates, balance, payments, utilisation, due-soon and overdue alerts.
- **Payday checklist (27th):** income, bills, savings and investment transfers.
- **Phone reminders:** `.ics` calendar file for the 27th and each card due date.
- **Sync between phones:** every change is saved on the phone first (IndexedDB, works offline) and synced to a Cloudflare D1 database in the background — on open, every minute, and right after each change.
- **Private:** the site and the data are behind Cloudflare Access; only the email addresses you allow can sign in (one-time PIN by email). The server checks the Access token on every request and keeps each email's data separate.
- **Backup:** export/import a JSON file any time.

## How it is built

| Part | Where | What it does |
|---|---|---|
| `index.html`, `app.js`, `parser.js` | Cloudflare Pages | The app (no build step) |
| `sw.js`, `manifest.webmanifest` | Cloudflare Pages | Offline use, install, Android share target |
| `functions/api/sync.js` | Cloudflare Pages Functions | Sync API: verifies the Access sign-in, reads/writes D1 |
| D1 database (binding `DB`) | Cloudflare | Master copy of the data (table `items`, created automatically) |
| Cloudflare Access | Cloudflare Zero Trust | Email one-time-PIN login, only your email allowed |
| IndexedDB | Each phone | Full offline copy + queue of changes not yet sent |

Free plan limits (D1: 5 GB storage, 5M rows read and 100k rows written per day; Access: up to 50 users) are far above what one person needs.

## Cloudflare setup

1. **Pages:** dash.cloudflare.com → *Workers & Pages* → *Create* → *Pages* → *Connect to Git* → choose this repo. Framework preset *None*, build command empty, build output directory `/`. Deploy and note the `https://<project>.pages.dev` address.
2. **D1:** *Storage & Databases* → *D1* → *Create database* → name `expense-tracker`.
3. **Bind it:** Pages project → *Settings* → *Bindings* → *Add* → *D1 database* → variable name `DB` → `expense-tracker`.
4. **Access:** one.dash.cloudflare.com → pick a team name (Free plan) → *Access* → *Applications* → *Add* → *Self-hosted*:
   - Domains: `<project>.pages.dev` and `*.<project>.pages.dev`
   - Session duration: 1 month
   - Policy: *Allow*, Include → *Emails* → your email(s)
   - Login method: *One-time PIN*
   - After saving, copy the **Application Audience (AUD) tag**.
5. **Variables:** Pages project → *Settings* → *Variables and secrets* → add `TEAM_DOMAIN` = `https://<team>.cloudflareaccess.com` and `POLICY_AUD` = the AUD tag.
6. **Redeploy:** *Deployments* → latest → *Retry deployment*.

Then open the pages.dev address on each phone, sign in with your email + PIN, and install it (iPhone: Share → Add to Home Screen; Android: ⋮ → Install app).

## Local testing

```
npx wrangler pages dev . --d1 DB=local-db --binding LOCAL_DEV_ONLY_EMAIL=you@example.com
```
`LOCAL_DEV_ONLY_EMAIL` skips the sign-in check — never set it on the real Cloudflare project.

## Supported message formats

Tested with typical messages from Saudi banks (POS/mada/Apple Pay purchases, online purchases, ATM withdrawals, incoming/outgoing transfers, salary, SADAD bills, refunds, credit card payments). If one is read wrongly, tap **Edit** before saving, or extend the rules in `parser.js` (`TYPES`, `CATS`, `MER_KEYS`).
