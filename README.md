# Expense tracker

A personal expense tracker that runs on Android and iPhone as an installable web app (PWA). Paste a bank SMS and it fills in the transaction for you.

**Open it:** https://salmanalaskar.github.io/expense-tracker/

## Features

- **Paste bank SMS** (Arabic or English, Arabic numerals too). It reads the amount, currency, merchant, type, card, date, time and day. Paste several messages at once, separated by a blank line. Duplicates are flagged.
- **Android share:** once installed, long-press an SMS → Share → *Expenses* and it opens already read.
- **Dashboard** with filters (date range incl. 27th→26th pay cycle, type, category, card, currency, merchant search): totals, daily/weekly spend, categories, top merchants, day of week, 6-month spend vs income.
- **Learns categories:** change a merchant's category once and it is remembered.
- **Credit cards:** statement day, due day and limit per card; statement balance, paid amount, utilisation, alerts 7 days before the due date and when overdue. Card-payment SMS clear the balance.
- **Payday checklist (27th):** log income, pay bills, transfer savings and investments; ticking logs the transaction.
- **Phone reminders:** downloads an `.ics` calendar file with repeating reminders for the 27th and each card due date.
- **Private:** all data stays on the phone (localStorage). Export/import a JSON backup to move between devices. Works offline.

## Install on your phone

- **iPhone (Safari):** open the link → Share → *Add to Home Screen*.
- **Android (Chrome):** open the link → menu ⋮ → *Install app* / *Add to Home screen*.

Use it from the home-screen icon: iOS can clear data of sites only opened in a Safari tab after a few weeks without use, but not of installed home-screen apps. Export a backup now and then anyway.

## Supported message formats

Tested with typical messages from Saudi banks (POS/mada/Apple Pay purchases, online purchases, ATM withdrawals, incoming/outgoing transfers, salary, SADAD bills, refunds, credit card payments). If a message is read wrongly, tap **Edit** before saving. To improve the parser, add the message to `parser.js` rules (`TYPES`, `CATS`, `MER_KEYS`).

## Files

| File | What it does |
|---|---|
| `index.html` | Layout and styles |
| `app.js` | App logic: storage, dashboard, cards, checklist, backup |
| `parser.js` | Bank SMS parser (Arabic + English) |
| `sw.js` | Offline cache |
| `manifest.webmanifest` | Install settings, icons, Android share target |

No build step and no dependencies: edit the files and push; GitHub Pages redeploys in about a minute. After an update, close and reopen the app (twice if needed) to pick up the new version.
