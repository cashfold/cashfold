# Implementation Plan: Fast and Safe Entry in the Add Sheet

**Branch**: `023-add-sheet-fast-entry` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/023-add-sheet-fast-entry/spec.md`

## Summary

Make the add sheet fast on phones and stop it losing or duplicating input (44 critique findings). Four changes carry most of it:

1. **One draft.** The sheet owns everything typed; the Expense, Income and Transfer views only read and write it. Dirtiness is derived, so tab changes cannot lose input or reset the warning.
2. **One write.** New payees and tags travel inside the add and update commands, so they commit or roll back with the transaction. A saved id is kept so a retried attachment updates instead of adding.
3. **Guarded closing.** The sheet stays mounted when Back removes it from the address, asks, and puts the history entry back.
4. **Touch entry.** The sheet focuses the amount itself, offers a decimal keypad with an operator row, four category chips and a list that opens on tap.

Decisions and rejected alternatives are in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript (strict), Node from `.nvmrc`

**Primary Dependencies**: React 19.3, Next 16 (static export), Headless UI 2.2.10 through `ui/kit`, Tailwind 4. No new dependency.

**Storage**: Local encrypted ledger. No schema, operation or payload change. Device-local `cashfold.ui` keeps its shape.

**Testing**: Vitest (unit), Vitest browser mode, Playwright (chromium, firefox, webkit, rtl, pseudo) with axe; manual checks on a real iPhone and Android phone

**Target Platform**: Browser, installed web app, Electron shell

**Project Type**: Web and desktop app in a pnpm monorepo

**Performance Goals**: Adding a transaction stays within spec 001's 200 ms; the keypad opens with the Add tap

**Constraints**: Offline, strict CSP and Trusted Types, WCAG 2.2 AA, en/uk/pl, right-to-left, money as `bigint`

**Scale/Scope**: One sheet, about 10 shared components it touches, 8 pull requests

## Constitution Check

| Principle | Result | Notes |
|---|---|---|
| I Zero knowledge | Pass | Nothing new leaves the device. The history entry carries no content. No draft is stored. |
| II DDD, III Hexagonal | Pass | Label creation inside a transaction command lives in `core`; the UI sends names; the worker mints ids. |
| IV CQRS | Pass | Still one write path through commands. |
| V Event sourcing | Pass | Same operations, written in one transaction. No version or upcaster needed. |
| VI Exact money | Pass | Amounts keep going through `ledger.parse`. The operator row only inserts text. |
| VII Local-first | Pass | Everything is local. |
| VIII Security | Pass | No new dependency, script or inline style attribute. The CSP spec must stay green with the keyboard-inset hook. |
| IX Simplicity | Pass | No new library or layer. Each addition traces to a requirement. |
| Quality gates | Pass | Core change is test-first; each story gets Playwright coverage. |

**Post-design re-check**: unchanged. No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/023-add-sheet-fast-entry/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-contract.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
packages/core/src/ledger/application/transaction-commands.ts   # newPayee / newTags in add and update
apps/web/src/worker/ledger-handlers.ts                          # mint ids for new labels
apps/web/src/app/layout.tsx                                     # viewport: resize content for the keyboard
apps/web/src/ui/transactions/
├── AddSheet.tsx, AddSheetHost.tsx, TransactionMode.tsx, TransferMode.tsx, TransactionsScreen.tsx
├── AmountInput.tsx, RatePrompt.tsx, recents.ts
├── draft.ts            # new: draft shape, dirtiness, validation, category match (pure)
├── save.ts             # new: one save path for entries and transfers
├── useSheetGuard.ts    # new: history, Back and unload guard
└── useTouchFocus.ts    # new: keyboard within the Add tap
apps/web/src/ui/kit/    # combobox-create, dialog, sheet, tabs, disclosure, confirm-dialog, input, listbox; new choice-chips, useKeyboardInset
apps/web/src/ui/shell/  # StatusProvider (clear, parameters), HelpDialog, AppShell (lock), add-context (openEdit), new-key.ts and NewKey.tsx (new)
apps/web/src/ui/ledger/AttachmentField.tsx
apps/web/src/ui/desktop/DesktopActions.tsx                      # Fold switch asks first
apps/web/src/ui/accounts/AccountsScreen.tsx                     # address that opens the add-account form
apps/web/src/ui/i18n/messages/{en,uk,pl}.json
e2e/ux-add.spec.ts
```

**Structure Decision**: Keep the existing layout. New modules are small: four in the sheet's folder, two in the shell and two in the kit.

## Delivery: one pull request each, in this order

| # | Title (release type `fix`) | Findings | Stories |
|---|---|---|---|
| 1 | Keep everything typed in the add sheet | F4, F5, F6, F17 | 2 |
| 2 | Ask before any way of closing discards an entry | F7, F18, F22, F34, F40, F41 | 2 |
| 3 | Save an entry exactly once and say what was saved | F8, F16, F33, F35 | 3 |
| 4 | Enter an amount and category quickly on a phone | F1, F2, F3, F14, F15, F26, F27, F28, F42 | 1 |
| 5 | Show errors at their fields | F9, F10, F11, F12, F30, F36 | 4 |
| 6 | Make transfers behave like the rest of the sheet | F20, F23, F24, F29, F31 | 5 |
| 7 | Handle no account, add the N key, correct the place hint | F19, F21, F25 | 6 |
| 8 | Meet contrast, target and focus-order rules | F13, F32, F37, F38, F39, F43, F44 | 7 |

- PR 1 introduces the draft that 2 to 6 build on, so it goes first.
- PR 4 starts with a spike on a real iPhone (research R4); it is the riskiest item.
- The place hint (F21) is a misleading privacy statement and can be pulled out and shipped at any time.

## Effects beyond the sheet

Shared components change behaviour everywhere they are used:

- Amount fields (accounts, budgets, goals, schedules, filters) get the decimal keypad and operator row, and report errors after the field is left.
- Every dialog on a phone stacks its buttons in reading order, so the main action moves to the bottom (F43).
- Placeholder colour, tab targets and "Keep editing" focus change app-wide.

## Complexity Tracking

No violations.
