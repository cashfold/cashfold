# Research: Fast and Safe Entry in the Add Sheet

No `NEEDS CLARIFICATION` items were open. These are the design decisions, from reading the code.

## R1. Where the typed values live

- **Decision**: A single draft owned by `AddSheet`; the mode views are controlled by it.
- **Rationale**: Today each mode holds its own state and passes only amount and note across (`modes.ts`), and `AddSheet` resets the dirty flag on a tab change. One owner fixes F6 and F17 and the clarified "keep everything".
- **Alternatives**: Keep all modes mounted and hidden (duplicate fields and ids, two forms); widen `Carry` (every new field must be remembered twice).

## R2. Saving payees and tags with the transaction

- **Decision**: `addTransaction` and `updateTransaction` accept new labels and submit them before their reference checks.
- **Rationale**: The command bus already runs each command in one transaction and rolls back on an error result (`sync/application/buses.ts`), so this gives atomicity with no new machinery.
- **Alternatives**: Delete orphans after a failure (more writes, syncs garbage, can itself fail); create labels last (the transaction needs their ids).

## R3. Retrying after an attachment failure

- **Decision**: Read the file bytes before saving. After a successful save keep the id in the draft, so the next Save updates it. Hide the kind tabs once saved. Catch a rejected attach call.
- **Rationale**: An unreadable file then saves nothing; a failed attach cannot duplicate.
- **Alternatives**: Put the file inside the command (attachments are a separate encrypted path).

## R4. Keyboard on a phone

- **Finding**: Headless UI 2.2.10 enables a dialog's initial focus only when the pointer is not coarse, so nothing is focused on touch. This also causes F40.
- **Decision**: Focus the amount explicitly. On iOS the keyboard opens only for focus made inside the tap, and the sheet mounts after a route change, so the Add tap first focuses an off-screen decimal input and the sheet moves focus to the amount when it mounts.
- **Risk**: Must be proven on a real iPhone before PR 4 builds on it. Fallback: render the sheet synchronously in the tap and push the address afterwards.
- **Status**: **Not proven on a device.** The spike (T027) needs a real iPhone and has not been run; the decision above is built as written, and the fallback has not been needed in emulation.
- **Found while building**: on a coarse pointer Headless UI also focuses the dialog itself after mounting, taking focus from the amount. `focusInSheet` hands it back within that `focusin`, so there is no gap for the keyboard to close in. Check this on the iPhone too, and whether Save stays above the keyboard (F27).
- **Limit**: A sheet opened from a link or reload has no tap, so the keyboard may stay closed on iOS.

## R5. Decimal keypad and operators

- **Decision**: `inputMode="decimal"` on touch, with a row of operator buttons (`+ − × ÷ ( )`) and the app language's decimal mark. Buttons insert at the cursor without taking focus. Mouse and keyboard devices are unchanged.
- **Rationale**: The keypad's decimal key follows the device's language, not the app's. The extra mark button keeps "the language's decimal mark" true without loosening the parser.
- **Supersedes**: Spec 020 chose the full keyboard because a number pad has no operators; the row removes that reason.
- **Alternatives**: Accept either mark everywhere (`1,500` becomes ambiguous in English); a custom keypad (large, and loses system behaviour).

## R6. Back, reload and history

- **Decision**: A guard hook. When the sheet's history entry is popped while the draft is dirty, the host keeps the sheet mounted, pushes the entry again and shows the question. Edit sheets move into the same host, so a change of route cannot unmount them, and push an entry too. While saving, a pop is undone silently. Leaving the unlocked state removes `?new=`; the history entry of an edit sheet is left behind, which is accepted. A Fold switch from the desktop menu goes through the guard, because the sheet now outlives a change of route. Closing goes back if the sheet pushed, and replaces if it was opened from a link. `beforeunload` covers reload.
- **Rationale**: The router cannot veto navigation. Keeping the component mounted keeps the draft with nothing stored.
- **Alternatives**: Session storage draft (writes entry content outside the encrypted store); `CloseWatcher` (no Safari).

## R7. Save above the keyboard

- **Decision**: `interactiveWidget: 'resizes-content'` in the viewport, plus a `visualViewport` hook that sets the sheet's inset variable for iOS.
- **Rationale**: Today's `keyboard-inset-height` is not provided by Safari.
- **Risk**: The hook writes a CSS variable from script; `ux-csp.spec.ts` must stay green. Reproduce F27 on a device first.

## R8. Category picking

- **Decision**: Chips for the 4 most recent in the direction and `immediate` on the combobox. The list shows every category once: recently used first, then groups with children indented, then "No category". Chips are shortcuts to entries that are also in the list.
- **Decision**: Recents keep their stored shape; trimming keeps up to 8 **per direction**.
- **Decision**: A pure matcher: full name wins, else a single partial match, else unresolved. Unresolved text is held in the draft so the control keeps showing it.

## R9. The N key

- **Decision**: A browser-only key listener like `PrivacyKeys` that matches the character, or the physical key on non-Latin layouts, and a browser-only row in `HelpContent`.
- **Rationale**: `HELP_SHORTCUTS` is tested against the desktop shell's table in both directions, so it must not gain a browser-only entry. Desktop keeps its primary+N.

## R10. The confirmation message

- **Decision**: Opening a sheet clears current messages. The text names kind, amount and category or account; the amount is omitted while privacy mode is on.
- **Alternatives**: Move messages to the top on phones (covers the top bar's Add button).

## R11. Footer order on phones

- **Decision**: Stack dialog actions in document order, so Save is last and nearest the keyboard.
- **Alternatives**: Reorder the document per breakpoint (breaks desktop order).
