---
description: "Task list for fast and safe entry in the add sheet"
---

# Tasks: Fast and Safe Entry in the Add Sheet

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/ui-contract.md](contracts/ui-contract.md), [quickstart.md](quickstart.md)

**Tests**: Included. The constitution requires test-first domain code and a Playwright test per P1 and P2 story. Write each story's tests first and see them fail.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run alongside other [P] tasks of the same phase (different files, nothing pending)
- `F1`..`F44` are findings in the design critique; `FR-` and `R` refer to spec.md and research.md

## Rules for every task

- Paths are from the repository root. `UI` means `apps/web/src/ui`.
- Every new or changed string goes into `UI/i18n/messages/en.json`, `uk.json` and `pl.json` in the same task. Never a literal in a component.
- Screens use `@/ui/kit`, not bare controls. Use logical CSS properties (`start`, `end`), never `left` or `right`.
- No new dependency. Money stays `bigint` through `ledger.parse`.
- Lines marked **PR n** are pull request boundaries from plan.md. Open one pull request per boundary, titled as `fix: ...`, without AI attribution.


## Phase 1: Setup

**Purpose**: a known baseline and shared test helpers.

- [X] T001 Run `pnpm install` and `pnpm verify`, then `pnpm exec playwright test -c e2e/playwright.config.ts e2e/ux-add.spec.ts --project=chromium --workers=3`. Record any failure that exists before this work in specs/023-add-sheet-fast-entry/quickstart.md
- [X] T002 Move `intoApp` and `addAccount` out of `e2e/ux-add.spec.ts` into a new `e2e/fixtures/add.ts`, add helpers `addCategoryExpense(page, amount, category)` and `openAdd(page)`, and import them in `e2e/ux-add.spec.ts`

## Phase 2: Foundational (blocks all stories)

**Purpose**: one draft owned by the sheet (research R1). Ships in PR 1 with the first half of User Story 2.

- [X] T003 Write failing unit tests in `UI/transactions/draft.test.ts`: `initialDraft` for new, edited expense, edited income, edited adjustment and edited transfer; `isDraftDirty` is false right after opening and true after any change, including a change on a hidden kind; switching kind keeps every value; category is held separately for expense and income
- [X] T004 Create `UI/transactions/draft.ts` (pure, no React). `EntryDraft` holds: kind (`expense` | `income` | `transfer` | `adjustment`); shared amount text, date-time, account id (a transfer's "from"), note, status; per direction (expense, income) a category that is either a chosen id or unresolved typed text; payee name and payee text, tag names and tag text, place name, latitude, longitude, isRefund, isPinned, attachment `{file, remove}`; transfer `toId`, arriving amount text, rate id; `savedId` (optional). Export `initialDraft(...)` and `isDraftDirty(initial, current)` (derived, reuse `isDirty` in `UI/transactions/dirty.ts`) The draft also records the id of the Fold it was opened in.
- [X] T005 In `UI/transactions/AddSheet.tsx` hold the draft in one `useState`, pass `draft` and `setDraft` to both modes, and derive dirtiness from `isDraftDirty`. Delete the `dirty`, `latest` and `carried` state and the line in the Tabs `onChange` that sets `dirty.current = false`. In `UI/transactions/modes.ts` remove `Carry`, `dirty` and `carry` from `ModeReport` (FR-011, FR-024)
- [X] T006 Make `UI/transactions/TransactionMode.tsx` read and write only the draft (remove its value `useState`s and the effect that clears the category when `kind` changes)
- [X] T007 Make `UI/transactions/TransferMode.tsx` read and write only the draft; "from" is the draft's account id. Then run `pnpm exec vitest run apps/web/src/ui/transactions` and `e2e/ux-add.spec.ts`

## Phase 3: User Story 2 - Nothing typed is lost or dropped (P1)

**Goal**: typed input is saved as seen or explained; no close path discards it silently.

**Independent test**: fill a form, use Back, switch tabs and close, and save with a half-typed category and a new payee.


### Keep what was typed (PR 1: F4, F5, F6, F17)

- [X] T008 [P] [US2] Write failing tests in `UI/transactions/draft.test.ts` for `matchCategory(text, options)`: (1) the category whose own name or `Parent › Child` label equals the text, if only one; (2) else the only category containing the text; (3) else unresolved, including two categories with the same name under different parents
- [X] T009 [P] [US2] Add Playwright tests to `e2e/ux-add.spec.ts`: payee, tag and attachment survive a switch to Transfer and back; Expense and Income keep their own category; a new payee and a new tag typed but not picked are saved; typed text matching one category saves it; text matching two or none saves nothing and stays in the field; details typed on a hidden tab are not recorded
- [X] T010 [US2] Implement `matchCategory` in `UI/transactions/draft.ts` using `includesLetters` from `UI/i18n/collation` and `labelKey` from `@cashfold/core`
- [X] T011 [US2] In `UI/transactions/TransactionMode.tsx` apply `matchCategory` when the category field loses focus and again in `submit`. Pass `onQueryChange` to the kit `Combobox`; hold unresolved text as a sentinel option so the input keeps showing it; block the save with new message `ledger.add.category.unresolved` (pick a category or clear the text) shown at the field with the kit `ErrorMessage` (FR-009)
- [X] T012 [US2] In `UI/kit/combobox-create.tsx` commit the typed text as the value when focus leaves the control, so it survives Headless UI's reset on close; in `UI/transactions/TransactionMode.tsx` a committed tag becomes a chip (respect `MAX_TAGS`, no duplicates by `labelKey`) and a committed payee stays in the field (FR-010). Add a case to `UI/kit/kit.browser.test.tsx`

### Guard every way of closing (PR 2: F7, F18, F22, F34, F40, F41)

- [X] T013 [US2] Add Playwright tests to `e2e/ux-add.spec.ts`: Back on a dirty new sheet and on a dirty edit sheet asks and loses nothing; Back while the question is open keeps editing; after closing a clean or discarded sheet one Back leaves the screen; leaving the screen by a navigation action while dirty asks; a sheet opened from `?new=expense` closes without leaving the app; reload while dirty raises the browser warning; on a mobile viewport with touch the question focuses "Keep editing". Back while a save is in progress does nothing: no question, and the sheet closes when the save ends. Locking with a dirty sheet discards it without a question, and unlocking shows no sheet. Cover the Fold rules with unit tests in `UI/transactions/useSheetGuard.test.ts`, as the web app cannot trigger a menu Fold switch: dirty asks before switching, confirm switches, keep editing stays, a switch during a save is ignored, and `run` is called only after the sheet has closed.
- [X] T014 [US2] Create `UI/transactions/useSheetGuard.ts` (research R6): pushes a history entry for sheets that have no `?new=` entry (edit sheets), reports a pop, re-pushes the entry when the draft is dirty, closes with `history.back()` when the sheet pushed the entry and `router.replace` when it was opened from a link, and adds a `beforeunload` listener only while dirty. The history entry carries no content. While `busy`, a pop only re-pushes the entry: no question and no close (FR-015). A change of route while dirty is treated like a pop.
- [X] T015 [US2] In `UI/transactions/AddSheetHost.tsx` keep `AddSheet` mounted with its last request when `?new=` disappears while dirty, restore the parameter and open the discard question; use `useSheetGuard` for closing. Move the two edit sheets out of `UI/transactions/TransactionsScreen.tsx` into `AddSheetHost`, opened through a new `openEdit` in `UI/shell/add-context.ts`, so they survive a change of route and get the same guard. In `UI/shell/AppShell.tsx`, when `core.phase` leaves `unlocked`, remove `new` from the address, and `account` too except on `/transactions/`, where it is a list filter (never before the first unlock, so a `?new=` link still opens) (FR-012, FR-014). A draft belongs to one Fold (FR-039). Export from `UI/transactions/useSheetGuard.ts` a `requestLeave(run)` that runs at once when the sheet is closed or clean and otherwise opens the discard question, running `run` only on confirm; while a save is in progress it does nothing and `run` is dropped. An open sheet is closed first, and `run` is called only after the history step back has completed, so the switch's navigation cannot race it. Call it around `openFold` in `UI/desktop/DesktopActions.tsx`. Any change of `ledger.fold.id` while a sheet is still open, clean or dirty (for example the Fold was removed), closes the sheet and drops the draft.
- [X] T016 [US2] In `UI/transactions/AddSheet.tsx` make Cancel disabled and `onClose` a no-op while `busy` (FR-015); change `ledger.add.discard.title` to mean "Discard your changes?" (FR-013)
- [X] T017 [US2] In `UI/kit/confirm-dialog.tsx` focus Cancel on touch too: Headless UI skips initial focus on coarse pointers, so focus it through a ref when `open` becomes true (research R4)

## Phase 4: User Story 3 - One save, one record, clearly confirmed (P1)

**Goal**: exactly one record per entry and a message that names it. **PR 3: F8, F16, F33, F35**

**Independent test**: make an attachment fail, save again, count the records; then record two entries in a row.

- [X] T018 [P] [US3] Write failing tests in `packages/core/src/ledger/application/transaction-commands.test.ts`: `addTransaction` and `updateTransaction` with `newPayee: {id, name}` and `newTags: [{id, name}]` create labels and transaction together; `newPayee` replaces `payeeId` and `newTags` are added to `tagIds`; names are validated as in `createPayee`/`createTag`; any error (including `rate_required` and an invalid name) leaves no new payee, tag or transaction
- [X] T019 [P] [US3] Write failing tests in `UI/transactions/save.test.ts` for a pure-ish `saveEntry(deps, draft)`: file bytes are read before anything is saved, and an unreadable file saves nothing; a failed or rejected attach returns the saved id; saving again with `savedId` updates and never adds; a second call while one is running does nothing. Also: a transfer saved twice in a row is added once; after a save that sent new labels, the reload is awaited. A save whose attach failed has already recorded the recent choices. A draft from another Fold saves nothing.
- [X] T020 [US3] Implement `newPayee` and `newTags` in `packages/core/src/ledger/application/transaction-commands.ts`: submit the label patches with `labelFieldPatch` before `checkReferences`; the command bus already rolls back the whole command on an error result (research R2) (FR-018). `newPayee` and `newTags` are top-level fields of `addTransaction` and fields of `changes` in `updateTransaction`; append the new tag ids before `validateTransactionEntry`, so `MAX_TAGS` covers them.
- [X] T021 [US3] In `apps/web/src/worker/ledger-handlers.ts` assign an id (`newIdV7`) to `newPayee` and to each entry of `newTags` (inside `changes` for an update) for `ledger.addTransaction` and `ledger.updateTransaction`
- [X] T022 [US3] Create `UI/transactions/save.ts` with `saveEntry`, moving the saving code out of `UI/transactions/TransactionMode.tsx`: send unknown payee and tag names as `newPayee`/`newTags` (drop the `labelId` helper), reuse existing labels by `labelKey`, and guard against re-entry. Handle transfers through `saveEntry` too, with the same re-entry guard, and call it from `UI/transactions/TransferMode.tsx`. `ledger.run` does not wait for the reload after an entry command (`ENTRIES` in `UI/ledger/LedgerProvider.tsx`), so when `newPayee` or `newTags` were sent, `await ledger.reload()` before returning, or the next entry creates a duplicate. `saveEntry` writes nothing when the current Fold is not the draft's Fold (FR-039).
- [X] T023 [US3] In `UI/transactions/TransactionMode.tsx` and `UI/transactions/AddSheet.tsx`: keep `savedId` in the draft after a failed attachment, hide the kind tabs once it is set, show `ledger.attachment.error.saved` (reworded to say: save again or remove the file), and add `ledger.attachment.error.unreadable` (FR-016, FR-017). At that first save also record the recent account and category, and take the saved values as the new dirty baseline. Closing while only the file is still unattached asks with new keys `ledger.add.partial.title` / `.body` (the transaction is saved, the file is not attached; close anyway?) instead of the discard question; other changes made after the save use the discard question.
- [X] T024 [US3] Write a failing test in `UI/shell/StatusProvider.test.tsx` for a `clear` action, then add `clear()` to `UI/shell/StatusProvider.tsx` and call it when `UI/transactions/AddSheet.tsx` mounts (FR-019, research R10)
- [X] T025 [US3] Change `done` in `UI/transactions/modes.ts` to pass message parameters, and show kind, amount and category (or account) for transactions and transfers, using new keys `status.transactionSaved.detail`, `status.transferSaved.detail` and `.private` variants without the amount, chosen while privacy mode is on (`UI/privacy/usePrivacy`). Update assertions in `e2e/ux-add.spec.ts` that expect the old text, and search `e2e/` for `Transaction saved`
- [X] T026 [US3] Add Playwright tests to `e2e/ux-add.spec.ts`: Enter pressed three times gives one row; a save that needs a rate leaves no new payee; the message names the entry, omits the amount in privacy mode and is gone when the next sheet opens. Also: two entries in a row with the same new payee create one payee; Enter pressed three times on a transfer gives one row. After a failed attachment, closing says the transaction is saved.

## Phase 5: User Story 1 - Record a purchase on a phone in four steps (P1)

**Goal**: Add, type, tap a category, Save. **PR 4: F1, F2, F3, F14, F15, F26, F27, F28, F42**

**Independent test**: on a touch phone viewport with past entries, record a categorised expense and count the interactions.

- [ ] T027 [US1] Spike on a real iPhone (research R4): on the Add tap focus an off-screen `inputMode="decimal"` input, then move focus to the amount when the sheet mounts. Also check whether Save is hidden by the keyboard (F27). Write the result, and whether the fallback (render synchronously, push the address after) is needed, into specs/023-add-sheet-fast-entry/research.md. Needs a person with the device
- [X] T028 [P] [US1] Add Playwright tests to `e2e/ux-add.spec.ts` with `hasTouch` and a 390x844 viewport: amount focused after tapping Add; four interactions to a categorised expense; chips show at most 4 categories of the direction; tapping the category control opens the list; each category listed once with one selected mark; switching tabs does not move focus to the amount; operator row inserts at the cursor and keeps focus
- [X] T029 [P] [US1] Write failing tests in `UI/transactions/recents.test.ts`: `recordRecents` keeps up to 8 category ids per direction, so income entries never push expense ones out; deleted, archived and other-direction ids are not offered
- [X] T030 [US1] Update `recordRecents` in `UI/transactions/recents.ts` to trim per direction (pass it the ids of the saved category's direction) and update its callers in `UI/transactions/save.ts`, including the transfer path. The stored shape does not change
- [X] T031 [US1] Create `UI/transactions/useTouchFocus.ts` and call it from `openAdd` in `UI/transactions/AddSheetHost.tsx` (every Add button goes through it): on coarse pointers open the keyboard within the tap, as the spike decided, and focus the amount when the sheet mounts. Focus the amount on open only: remove `autoFocus` from the amount in both `UI/transactions/TransactionMode.tsx` and `TransferMode.tsx`, and drive focus from a flag in `AddSheet.tsx` that is cleared after the first mount, so a view that remounts on a tab change takes no focus (FR-001, FR-007)
- [X] T032 [US1] In `UI/transactions/AmountInput.tsx` on coarse pointers use `inputMode="decimal"` and render a row of kit buttons `+ − × ÷ ( )` plus the app language's decimal mark, which insert at the cursor without taking focus (`preventDefault` on pointer down) and have spoken names (new keys `ledger.amount.op.*`). Mouse devices keep today's field. Update `UI/transactions/AmountInput.test.tsx` and `AmountInput.browser.test.tsx` (FR-002, research R5)
- [X] T033 [US1] Add an `emphasis` option to `UI/transactions/AmountInput.tsx` (1.5rem, weight 700, tabular figures, via a wrapper or class on `UI/forms/Field.tsx`; do not edit vendored kit styles for this) and set it on the sheet's main amount in both modes (FR-003)
- [X] T034 [P] [US1] Create `UI/kit/choice-chips.tsx` (labelled group of toggle buttons with `aria-pressed`, 44px hit area, wraps), export it from `UI/kit/index.ts` and cover it in `UI/kit/kit.browser.test.tsx`
- [X] T035 [US1] In `UI/transactions/TransactionMode.tsx`: show chips for the 4 most recently used categories of the direction (all if fewer, no row if none); tapping one selects it and does not save; pass `immediate` to the `Combobox`; order the list recently used first, then each parent with children indented, then "No category"; each category once; drop the `(recent)` suffix and the `ledger.add.recent` key (FR-004, FR-005)
- [X] T036 [US1] Add `interactiveWidget: 'resizes-content'` to `viewport` in `apps/web/src/app/layout.tsx`; create `UI/kit/useKeyboardInset.ts` that sets the sheet's inset variable from `visualViewport` through CSSOM and use it in `UI/kit/sheet.tsx`. Run `e2e/ux-csp.spec.ts` (FR-006, research R7)
- [X] T037 [US1] In `UI/transactions/AddSheet.tsx` disable Save while `ledger.basics` is undefined (FR-008)

## Phase 6: User Story 4 - See what is wrong, where (P2)

**Goal**: the first wrong field is shown, focused and announced. **PR 5: F9, F10, F11, F12, F30, F36**

**Independent test**: save with each field missing or invalid on a short phone screen.

- [ ] T038 [US4] Write failing tests in `UI/transactions/draft.test.ts` for `validateDraft`, returning failures in screen order as `{field, key}`: amount present, parses for the currency, above zero (non-zero for an adjustment); category has no unresolved text; date present and valid; tags at most `MAX_TAGS`; place needs both coordinates in range when any part is filled; transfer needs two different accounts and both amounts
- [ ] T039 [US4] Implement `validateDraft` in `UI/transactions/draft.ts`, reusing `parseMoney` through an injected parser
- [ ] T040 [US4] In `UI/transactions/TransactionMode.tsx` and `TransferMode.tsx` replace the single bottom `role=alert` with field `error` props, focus and scroll to the first failure, open "More details" if it is inside, and remove `required` from the date field. Keep the bottom message only for errors that belong to no field (FR-020, FR-022). Scroll that bottom message into view when it appears (SC-006).
- [ ] T041 [US4] In `UI/transactions/AmountInput.tsx` show a parse problem only when the field is not focused or a save was attempted; add keys `ledger.amount.empty` ("Enter an amount") and `ledger.amount.wrong_mark` naming the decimal mark to use; update `AmountInput.test.tsx` and check `e2e/ux-amount-math.spec.ts` (FR-021). This changes every amount field
- [ ] T042 [US4] In `UI/transactions/RatePrompt.tsx` add an `onBack` button that returns to the form with the draft intact, and wire it in both modes and in `UI/transactions/AddSheet.tsx` (`rateMode`) (FR-023)
- [ ] T043 [US4] Add Playwright tests to `e2e/ux-add.spec.ts` on a short viewport: empty amount, cleared date, half a place and an unresolved category each show a visible, focused, `aria-invalid` field; typing `12 +` shows nothing until blur; Back from the rate step keeps every value

## Phase 7: User Story 5 - Transfers behave like the rest (P2)

**Goal**: transfers keep input, start from the usual account and explain themselves. **PR 6: F20, F23, F24, F29, F31**

**Independent test**: start an expense, switch to Transfer and back; open Transfer with one account and with two.

- [ ] T044 [US5] Add Playwright tests to `e2e/ux-add.spec.ts` and check `e2e/us3-transfers.spec.ts`: new transfer starts from the last-used account; amount, date, account and note survive switching; one account shows the explanation and a working way to add an account; titles say transfer; a stale hint disappears. The amount is the first field of the transfer form.
- [ ] T045 [US5] In `UI/transactions/draft.ts` default the account with `pickDefaultAccount` for transfers too and choose a different "to" account; add cases to `draft.test.ts` (FR-025)
- [ ] T046 [US5] In `UI/transactions/TransferMode.tsx`: with fewer than 2 usable accounts render `ledger.xfer.needTwo` and a link to add an account instead of the form, and clear the suggest hint when amount, date or either account changes; in `UI/transactions/AddSheet.tsx` hide Save in that case (FR-026, FR-027). The link goes to `/accounts/` with a query parameter that opens the add-account form; add that parameter in `UI/accounts/AccountsScreen.tsx` here. Put the "Amount leaving" field first in the form, above "From account" and "To account" (F28).
- [ ] T047 [US5] In `UI/transactions/AddSheet.tsx` use `ledger.xfer.add` / `ledger.xfer.edit` as the title in transfer mode, and rewrite `ledger.xfer.suggest.noRate` (and any other transfer string that mentions a control the sheet does not have, such as "add a rate below") in the three catalogues (FR-027)

## Phase 8: User Story 6 - Get started and get there from anywhere (P2)

**Goal**: no dead end, an N shortcut, a truthful hint. **PR 7: F19, F21, F25**. T048 may ship alone at any time.

**Independent test**: press Add with no account; press N on several screens; read the place hint.

- [ ] T048 [US6] Rewrite `ledger.tx.place.hint` in the three catalogues: decimal degrees, for example from a map; encrypted on this device and synced with the transaction. Remove "Stored on this device only" (FR-030). Search `docs/` for the same claim
- [ ] T049 [US6] Write failing tests in `UI/shell/new-key.test.ts` for `isNewKey(event)`: true for `event.key` n or N, or for `event.code` `KeyN` when `event.key` is not a Latin letter (a Ukrainian layout types т there), with no modifier, not repeated, not already handled, and not from an input, textarea, select or editable element
- [ ] T050 [US6] Create `UI/shell/new-key.ts` and `UI/shell/NewKey.tsx` on the model of `UI/privacy/PrivacyKeys.tsx`: browser only, no dialog open, not covered; calls `openAdd()`. Mount it in `UnlockedShell` in `UI/shell/AppShell.tsx` (FR-029)
- [ ] T051 [US6] In `UI/shell/HelpDialog.tsx` add a browser-only row for N. Do not add it to `HELP_SHORTCUTS` in `packages/platform`, which the desktop shell's tests compare with its own table. Update `UI/shell/HelpDialog.test.tsx` and `e2e/ux-help.spec.ts`
- [ ] T052 [US6] In `UI/transactions/AddSheet.tsx` give the no-account state a footer with Close and a button that closes and opens the add-account form on `/accounts/`, using the query parameter added in T046 (FR-028)
- [ ] T053 [US6] Add Playwright tests to `e2e/ux-add.spec.ts`: no account shows both buttons and adding an account works; N opens from Overview, types `n` in a text field, and does nothing while a dialog is open

## Phase 9: User Story 7 - Usable by everyone, and consistent (P3)

**Goal**: WCAG 2.2 AA and one look. **PR 8: F13, F32, F37, F38, F39, F43, F44**

**Independent test**: both themes, touch and keyboard only, in English, Ukrainian and Polish.

- [ ] T054 [US7] Add Playwright assertions to `e2e/ux-add.spec.ts`: dark theme placeholders reach 4.5:1 (compute from styles, axe missed this); tabs, list buttons, switches and the attachment button are at least 44x44 on touch; keyboard focus in a phone footer follows visual order; "More details" does not truncate in `uk` and `pl`
- [ ] T055 [P] [US7] Add `dark:placeholder:text-zinc-400` in `UI/kit/input.tsx`, `combobox.tsx`, `listbox.tsx` and `textarea.tsx` (FR-031)
- [ ] T056 [US7] Give tabs and the combobox open button a 44px hit area on coarse pointers with `TouchTarget` from `UI/kit/button.tsx`, in `UI/kit/tabs.tsx`, `UI/kit/combobox.tsx` and `UI/kit/switch.tsx` (FR-032)
- [ ] T057 [P] [US7] In `UI/transactions/AddSheet.tsx` pass the form as `children` of `Tabs` so each tab controls a panel (no tabs when editing or on the rate step) (FR-033) Panels remount the form on each tab change: check that focus stays on the selected tab (FR-007).
- [ ] T058 [P] [US7] In `UI/kit/dialog.tsx` `DialogActions` stack in document order below `sm` (`flex-col`), so Save is last; check screenshots of confirm dialogs and `e2e/ux-responsive.spec.ts` (research R11)
- [ ] T059 [US7] In `UI/kit/disclosure.tsx` stack summary under title below `sm` without truncation, and shorten `ledger.add.moreSummary` in the three catalogues
- [ ] T060 [US7] In `UI/ledger/AttachmentField.tsx` hide the file input, open it from a kit outline button, show the chosen file name, and use the app's text sizes; even out text sizes in `UI/transactions/AmountInput.tsx` per DESIGN.md (FR-034)

## Phase 10: Polish and cross-cutting

**Purpose**: prove the constraints that span stories (FR-035 to FR-038).

- [ ] T061 Add a Playwright test to `e2e/ux-add.spec.ts`: opening an existing transaction and saving without changes leaves its row and balance identical, and adding works with the network offline (FR-037, FR-038)
- [ ] T062 Run `pnpm exec playwright test -c e2e/playwright.config.ts --workers=3` on all projects (including `rtl`, `pseudo`, `a11y.spec.ts`), `pnpm --filter @cashfold/web test:browser`, `pnpm verify` and `pnpm check:docs`; fix what fails
- [ ] T063 Walk every scenario in specs/023-add-sheet-fast-entry/quickstart.md on a real iPhone, a real Android phone, the desktop app, and with VoiceOver or TalkBack. Needs a person with the devices
- [ ] T064 Update the shortcut and add-sheet descriptions in `docs/` if they changed, then run `/cashfold-review` on the diff before each pull request
- [ ] T065 Re-run `/impeccable critique` on the add sheet and check SC-008: none of the 8 P1 findings and at least 30 of 40

## Dependencies

- Setup, then Foundational, then the stories.
- US2 (PR 1, then PR 2) first: it completes the draft that the others build on.
- US3 needs US2's PR 1. US1 needs US3 (it edits `save.ts`). T027 (the iPhone spike) can be done at any time before the rest of US1.
- US4 needs US1 (both change `AmountInput.tsx`). US5 needs only the draft, but follows US4 so the two do not edit `TransferMode.tsx` at once.
- US6 needs US5's add-account link (T046) for its no-account button; the rest of it is independent of US3 to US5. T048 (place hint) depends on nothing.
- US7 goes last: it touches shared kit files that earlier stories also change.
- The message catalogues are edited by most tasks, so tasks that add strings are never run in parallel.

## Parallel opportunities

- US2: the two test tasks marked [P] (unit and Playwright).
- US3: the core command tests and the `saveEntry` tests.
- US1: the Playwright tests, the recents tests and the chips component.
- US7: placeholder colour, tab panels and dialog footer.

Example for US3: write the tests in `transaction-commands.test.ts` and in `save.test.ts` at the same time, then implement in order core, worker, `save.ts`, sheet.

## Implementation strategy

- **MVP**: Setup, Foundational and User Story 2. It stops the silent data loss and ships as PR 1 and PR 2.
- **All P1**: add US3 (no duplicates) and US1 (fast phone entry). This covers the 8 P1 findings.
- **Then**: US4, US5, US6 and US7, one pull request each, validating the story's independent test before the next.
