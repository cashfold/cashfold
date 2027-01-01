# Quickstart: validating the add sheet

## Run

```sh
pnpm install
pnpm --filter @cashfold/web dev            # http://localhost:3000
pnpm exec vitest run apps/web/src/ui/transactions packages/core/src/ledger
pnpm --filter @cashfold/web test:browser
pnpm exec playwright test -c e2e/playwright.config.ts e2e/ux-add.spec.ts --project=chromium --workers=3
pnpm verify
```

`ux-add.spec.ts` skips WebKit (no OPFS in workers there), so iOS behaviour is checked by hand.

Set up: create a local account, two accounts, and record a few expenses with categories.

## Scenarios

| # | Do | Expect |
|---|---|---|
| 1 | Phone: tap Add, type, tap a chip, Save | Keypad already open; four interactions |
| 2 | Type `12` then `+ 3` with the operator row | Result shown; saved exactly |
| 3 | Add payee, tag, attachment; switch to Transfer and back | All still there |
| 4 | Type part of a category that matches two; Save | Nothing saved; message at the field; text kept |
| 5 | Type a new payee, do not pick it; Save | Payee saved with the entry |
| 6 | Half-fill, then Back (also while editing) | Asked; "Keep editing" focused; nothing lost |
| 7 | Close a clean sheet, press Back once | Previous screen |
| 8 | Make the attachment fail, Save twice | One transaction |
| 9 | Make the save fail with a new payee typed | No new payee in the list |
| 10 | Short screen: clear the date, Save | App's message, scrolled to and focused |
| 11 | One account: choose Transfer | Explained, with a way to add an account |
| 12 | No account: Add | Buttons to add an account and close |
| 13 | Press N on Overview; press N in a text field | Opens; types "n" |
| 14 | Dark theme, keyboard only, pseudo and rtl projects | No axe errors, no clipping |
| 15 | Desktop: half-fill, switch Fold from the menu | Asked first; keeping the entry keeps the Fold |

Also check by hand on a real iPhone and Android phone (keyboard opens, Save visible) and with VoiceOver or TalkBack.
