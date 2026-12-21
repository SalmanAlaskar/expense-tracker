# Expense tracker

A personal expense tracker that runs on Android and iPhone as an installable web app (PWA), synced between phones through Cloudflare. Paste a bank SMS and it fills in the transaction for you.

## Features

- **Look:** dark fintech design with colour-coded category icons, a category donut chart, card-style credit cards and a floating tab bar with a big + button.
- **English / Arabic:** switch from the top bar or Settings; Arabic flips the whole layout right-to-left. Translations live in `public/i18n.js`.
- **Updates:** Settings shows the version and has an *Update now* button that clears the phone's saved copy and reloads.

- **Paste bank SMS** (Arabic or English, Arabic numerals too): amount, currency, merchant, type, card, date, time, day. Several messages at once; duplicates flagged.
- **Android share:** long-press an SMS → Share → *Expenses*.
- **Dashboard** for any period (this/last month, 27th→26th pay cycle, 3 months, year, all, custom) with comparison to the previous period.
- **Filters** shared by Dashboard and History: spending/income, amount range, and multi-select type, category, card and currency; search across merchant, note, amount and the original SMS.
- **History:** totals for what's shown, sort by date or amount, long-press or *Select* for bulk category change, share or delete (with undo).
- **Share & export** whatever is on screen (or just the selected rows): summary text, a summary picture, a PDF report (via the print screen), or a CSV spreadsheet.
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
| `public/` (`index.html`, `app.js`, `i18n.js`, `parser.js`, `sw.js`, manifest, icons) | Cloudflare Workers static assets | The app (no build step), offline use, install, Android share |
| `worker.js` + `functions/api/sync.js` | Cloudflare Worker | Sync API: verifies the Access sign-in, reads/writes D1 |
| `wrangler.jsonc` | — | Worker settings and the D1 binding |
| D1 database (binding `DB`) | Cloudflare | Master copy of the data (table `items`, created automatically) |
| Cloudflare Access | Cloudflare Zero Trust | Email one-time-PIN login, only your email allowed |
| IndexedDB | Each phone | Full offline copy + queue of changes not yet sent |

Free plan limits (D1: 5 GB storage, 5M rows read and 100k rows written per day; Access: up to 50 users) are far above what one person needs.

## Cloudflare setup (Workers)

1. dash.cloudflare.com → *Workers & Pages* → *Create* → *Import a repository* → this repo. Build command empty, deploy command `npx wrangler deploy`. Deploy. The D1 database `expense-tracker` is created automatically from `wrangler.jsonc`.
2. Note the address: `https://expense-tracker.<subdomain>.workers.dev`.
3. Access: one.dash.cloudflare.com → *Access* → *Applications* → *Add* → *Self-hosted*, domain = that workers.dev address, session 1 month, policy *Allow* → *Emails* → your email, login method *One-time PIN*. Copy the **AUD tag**.
4. Worker → *Settings* → *Variables and secrets*: `TEAM_DOMAIN` = `https://<team>.cloudflareaccess.com`, `POLICY_AUD` = the AUD tag (kept across deploys by `keep_vars`).
5. Worker → *Settings* → *Domains & Routes*: turn **off** *Preview URLs* (only the protected address should serve the app).

## Local testing

```
npx wrangler dev --var LOCAL_DEV_ONLY_EMAIL:you@example.com
```
`LOCAL_DEV_ONLY_EMAIL` skips the sign-in check — never set it on the real Cloudflare project.

## Supported message formats

Tested with typical messages from Saudi banks (POS/mada/Apple Pay purchases, online purchases, ATM withdrawals, incoming/outgoing transfers, salary, SADAD bills, refunds, credit card payments). If one is read wrongly, tap **Edit** before saving, or extend the rules in `parser.js` (`TYPES`, `CATS`, `MER_KEYS`).
