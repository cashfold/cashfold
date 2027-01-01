---
target: add-transaction sheet
p3_count: 16
url: 
pr: 
title: "Add transaction"
total_score: 21
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 8
p2_count: 20
heuristics: [{"n":1,"score":2},{"n":2,"score":3},{"n":3,"score":2},{"n":4,"score":2},{"n":5,"score":1},{"n":6,"score":2},{"n":7,"score":2},{"n":8,"score":3},{"n":9,"score":2},{"n":10,"score":2}]
target_identity: "file:apps/web/src/ui/transactions/AddSheet.tsx"
target_fingerprint: "sha256:089168edc6ae8451efebd8ef0543b8474375ce1d5c2aa67b1eebb534d1df3c01"
target_path: apps/web/src/ui/transactions/AddSheet.tsx
timestamp: 2027-01-01T15-22-18Z
slug: src-ui-transactions-addsheet-tsx
---
## Add-transaction sheet: design critique

### The short version
Exact money handling and sensible defaults, but fast entry is missed on phones (no amount focus, letter keyboard, 6 interactions with a category against a target of 4), and input can be lost silently. Biggest opportunity: amount plus one-tap category as the whole default flow.

### Does it feel made for Cashfold?
Mostly not yet: a competent tabbed form another finance app could use unchanged. Cashfold shows in the live sum, balances in the account picker and the inline rate step.

Automated scan: two off-scale font-size warnings in components the sheet does not render, and one nested-card warning on the storage notice behind it (both not the sheet). axe found no violations in 10 states but missed a 2:1 dark placeholder. Measurements confirmed touch focus, placeholder and toast overlap, and alone caught small targets, footer focus order and uneven sizes. Alignment was not measured (sign-in wall).

### What's working
- Exact sums shown as typed; triple Enter saved one record.
- Last-used account and current time filled in; Save pinned on phones.
- Cancel, Escape and backdrop ask before discarding.

### Fix first (8)
1. **On a phone, the amount isn't ready to type.** Focus it explicitly inside the tap gesture; add a touch test. Where: transactions/TransactionMode.tsx:275, kit/dialog.tsx:34
2. **Money is typed on the letter keyboard.** Decimal keypad with an operator row. Where: transactions/AmountInput.tsx:40
3. **Tapping Category does nothing.** Open on tap; recent-category chips. Where: kit/combobox.tsx:73, TransactionMode.tsx:282
4. **A typed category is silently dropped.** Accept the highlighted match or block Save. Where: TransactionMode.tsx:282
5. **A typed new payee is silently dropped.** Keep the typed text (tags untested). Where: kit/combobox-create.tsx, TransactionMode.tsx:216
6. **Switching Expense to Income turns off the discard warning.** Don't reset the dirty flag. Where: transactions/AddSheet.tsx:70
7. **The Back gesture throws away a half-filled entry.** Ask, or keep a draft. Where: transactions/AddSheetHost.tsx:10
8. **Retrying a failed attachment can save the transaction twice** (code only). Switch to editing the saved one; catch read errors. Where: TransactionMode.tsx:184

### Worth fixing (20)
9. **Errors appear off screen, so Save seems dead.** Error at field, scroll and focus. TransactionMode.tsx:305, TransferMode.tsx:132
10. **Errors aren't tied to fields.** TransactionMode.tsx:133, TransferMode.tsx:70
11. **An empty amount gets a lecture about decimal separators.** "Enter an amount." TransactionMode.tsx:134
12. **Errors fire while you're still typing.** Validate on blur; name the separator. AmountInput.tsx:28
13. **Dark-theme placeholders are nearly invisible** (2.01:1). kit/combobox.tsx:90, input.tsx, listbox.tsx
14. **Recent categories appear twice, both marked selected.** TransactionMode.tsx:86
15. **The category list is long and flat.** Group, add frequent, "No category" last. TransactionMode.tsx:78
16. **The "saved" message covers Cancel.** shell/StatusProvider.tsx:35
17. **Switching to Transfer and back loses the date and account.** transactions/modes.ts:2
18. **Back doesn't apply to editing** (code). TransactionsScreen.tsx:339
19. **No new-transaction shortcut in the browser.** shell/AppShell.tsx:124, HelpDialog.tsx:49
20. **Transfer text points to things that aren't there.** i18n/messages/en.json:472
21. **The place hint misleads about privacy.** Confirm place syncs, then reword. en.json:443
22. **"Discard this transaction?" sounds like deleting it.** AddSheet.tsx:80
23. **With one account, Transfer is a dead end.** TransferMode.tsx:27
24. **Transfer ignores the last-used account.** TransferMode.tsx:26
25. **With no account, the sheet has no button at all.** AddSheet.tsx:66
26. **The amount doesn't stand out.** AmountInput.tsx:39
27. **The phone keyboard will probably hide Save** (code only). kit/sheet.tsx:27
28. **Choosing Transfer jumps focus to the third field.** Amount first; autofocus on open only. TransferMode.tsx:109

### Polish (16)
29. Transfer keeps the "transaction" title. AddSheet.tsx:57
30. The exchange-rate step has no way back. RatePrompt.tsx:16
31. A transfer hint stays after it's resolved. TransferMode.tsx:53
32. "More details" wraps and its summary is cut off on phones. kit/disclosure.tsx:43
33. "Transaction saved" says nothing about what was saved. AddSheet.tsx:40
34. Cancel still works mid-save. AddSheet.tsx:60
35. A failed save can leave unused payees and tags. TransactionMode.tsx:158
36. A cleared date shows the browser's own error bubble. TransactionMode.tsx:295
37. The attachment button is the browser's raw file control. ledger/AttachmentField.tsx:80
38. Some touch targets are under 44px (tabs, list arrows, pin switch, file input). kit/tabs.tsx:37
39. Tabs aren't linked to their content. kit/tabs.tsx:32
40. On touch, the discard prompt doesn't focus "Keep editing". kit/confirm-dialog.tsx:38
41. Closing the sheet leaves a Back press that does nothing. AddSheetHost.tsx:28
42. Save is offered while the sheet is still loading. AddSheet.tsx:58
43. On phones Save sits above Cancel but focus reaches Cancel first. kit/dialog.tsx
44. Text sizes are uneven. ledger/AttachmentField.tsx, AmountInput.tsx

### How different visitors fare
- Someone logging on the way out: hunts for the decimal point and the category arrow; a Back swipe loses it all.
- First-time user: Add leads to a sheet with no button.
- Frequent user: no shortcut or add-another; toast covers Cancel.
- Screen reader or keyboard user: not told which field is wrong; loses place on tabs.
- Shared-Fold member: nothing says which Fold gets the entry (untested).

### Design health: 21 of 40, acceptable
Scores in heuristic order: 2, 3, 2, 2, 1, 2, 2, 3, 2, 2.

### Worth thinking about
- Should sums decide the keyboard for every entry?
- Could tapping a category chip save the entry?
- Should the sheet ever lose typed money?
- Do date, account and three tabs all need to be visible?

#### All Findings
| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| F1 | P1 | 7 | TransactionMode.tsx:275 | On a phone, the amount isn't ready to type | Explicit focus |
| F2 | P1 | 7 | AmountInput.tsx:40 | Money is typed on the letter keyboard | Decimal keypad |
| F3 | P1 | 6,7 | kit/combobox.tsx:73 | Tapping Category does nothing | Open on tap, chips |
| F4 | P1 | 5 | TransactionMode.tsx:282 | A typed category is silently dropped | Accept match or block |
| F5 | P1 | 5 | kit/combobox-create.tsx | A typed new payee is silently dropped | Keep typed text |
| F6 | P1 | 3,5 | AddSheet.tsx:70 | Switching to Income turns off the discard warning | Keep dirty flag |
| F7 | P1 | 3,5 | AddSheetHost.tsx:10 | Back throws away a half-filled entry | Guard or draft |
| F8 | P1 | 5 | TransactionMode.tsx:184 | Attachment retry can save twice | Edit saved id |
| F9 | P2 | 1,9 | TransactionMode.tsx:305 | Errors appear off screen | Error at field |
| F10 | P2 | 9 | TransactionMode.tsx:133 | Errors aren't tied to fields | Pass error |
| F11 | P2 | 9 | TransactionMode.tsx:134 | Empty amount error is about separators | New message |
| F12 | P2 | 9 | AmountInput.tsx:28 | Errors fire mid-typing | Validate on blur |
| F13 | P2 | a11y | kit/combobox.tsx:90 | Dark placeholders nearly invisible | Dark colour |
| F14 | P2 | 6 | TransactionMode.tsx:86 | Recent categories duplicated | Dedupe |
| F15 | P2 | 6 | TransactionMode.tsx:78 | Category list long and flat | Group |
| F16 | P2 | 1,3 | StatusProvider.tsx:35 | Saved message covers Cancel | Top placement |
| F17 | P2 | 4,7 | modes.ts:2 | Tab switch loses date and account | Carry values |
| F18 | P2 | 3 | TransactionsScreen.tsx:339 | Back doesn't apply to editing | Same guard |
| F19 | P2 | 7,10 | AppShell.tsx:124 | No browser shortcut | Add N |
| F20 | P2 | 2,10 | en.json:472 | Transfer text points to missing things | Fix copy |
| F21 | P2 | 2,10 | en.json:443 | Place hint misleads | Reword |
| F22 | P2 | 2 | AddSheet.tsx:80 | Discard wording sounds like delete | "Discard your changes?" |
| F23 | P2 | 4,5 | TransferMode.tsx:27 | One-account transfer dead end | Explain |
| F24 | P2 | 4 | TransferMode.tsx:26 | Transfer ignores last-used account | pickDefaultAccount |
| F25 | P2 | 3,9 | AddSheet.tsx:66 | No-account sheet has no button | Add actions |
| F26 | P2 | 8 | AmountInput.tsx:39 | Amount doesn't stand out | Large figure |
| F27 | P2 | 3 | kit/sheet.tsx:27 | Keyboard probably hides Save | visualViewport |
| F28 | P2 | 4 | TransferMode.tsx:109 | Transfer steals focus | Autofocus on open only |
| F29 | P3 | 4 | AddSheet.tsx:57 | Transfer keeps transaction title | Transfer titles |
| F30 | P3 | 3 | RatePrompt.tsx:16 | Rate step has no way back | Add Back |
| F31 | P3 | 1 | TransferMode.tsx:53 | Stale transfer hint | Clear on change |
| F32 | P3 | 8 | kit/disclosure.tsx:43 | More details wraps and truncates | Shorten |
| F33 | P3 | 1 | AddSheet.tsx:40 | Bare saved message | Include details |
| F34 | P3 | 5 | AddSheet.tsx:60 | Cancel works mid-save | Disable |
| F35 | P3 | 5 | TransactionMode.tsx:158 | Orphan payees and tags | Create with transaction |
| F36 | P3 | 4 | TransactionMode.tsx:295 | Native date bubble | App error |
| F37 | P3 | 4 | AttachmentField.tsx:80 | Raw file input | Kit button |
| F38 | P3 | a11y | kit/tabs.tsx:37 | Touch targets under 44px | Extend hit area |
| F39 | P3 | a11y | kit/tabs.tsx:32 | Tabs lack panels | Pass children |
| F40 | P3 | 5 | kit/confirm-dialog.tsx:38 | Keep editing not focused on touch | Explicit focus |
| F41 | P3 | 3 | AddSheetHost.tsx:28 | Dead history entry | router.back |
| F42 | P3 | 1 | AddSheet.tsx:58 | Save offered while loading | Disable |
| F43 | P3 | a11y | kit/dialog.tsx | Footer focus order reversed on phones | Match order |
| F44 | P3 | 4 | AttachmentField.tsx | Uneven text sizes | Use type roles |

#### Heuristic Scores
1: 2, 2: 3, 3: 2, 4: 2, 5: 1, 6: 2, 7: 2, 8: 3, 9: 2, 10: 2

#### Run Details
Method: dual-agent (A: a857d3924442f2356 · B: ad7ccd775c9080698)
measure align/optical: did not reach the sheet (no local account in its browser); sheet unmeasured. Overlay run once at 1280x800. Real devices, WebKit, Firefox, screen reader output, uk/pl and RTL not checked.
