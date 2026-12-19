# Voltslip

A refund exception ledger for Shopify stores. Upload the CSV exports you already have and see which refunds break your own rules.

Live: https://fizzle89.github.io/voltslip/

## What it does

Reads exported refunds, approval records and support conversations, then flags five kinds of exception:

1. Duplicate refunds on the same order.
2. Refunds with no approval on record.
3. Refunds above the approved limit.
4. Refunds above the order total.
5. Refunds with no support conversation behind them.

## How it works

- `index.html` is the page and the whole interface.
- `engine.js` holds the five rules, the CSV parsing and the ledger logic.
- Everything runs in the browser. Files are read locally and never uploaded; there is no backend and no account.
- `samples/` holds example exports to try it against.

## Run

Open `index.html` in a browser, or serve the folder with `python3 -m http.server`.

## State

Live page, working on its sample exports, with a one time Pro unlock on the page. No run against a real store's exports is recorded in this repo, so treat the first run on your own data as a test and check the flagged rows by hand before acting on them.
