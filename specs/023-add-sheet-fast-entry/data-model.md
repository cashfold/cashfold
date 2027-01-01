# Data Model

No stored record, operation or preference changes shape.

## Entry draft (in memory, one per open sheet)

| Group | Values |
|---|---|
| Kind | `expense`, `income`, `transfer` (`adjustment` only when editing one) |
| Shared | amount text, date and time, account id (a transfer's "from"), note, status |
| Per direction | category: a chosen id, or typed text that is unresolved, for expense and for income |
| Transaction only | payee (chosen or typed), tags and tag text, place name, latitude, longitude, refund, pinned, attachment choice |
| Transfer only | "to" account id, arriving amount text, rate id |
| Save state | saved transaction id (set after a save whose attachment failed) |

**Rules**

- Dirty = the draft differs from what it held when the sheet opened. Derived, never set by hand.
- Save reads only the values of the visible kind.
- The draft is dropped on close and on lock. It is never written to storage.

**States**: editing → saving → closed; saving → editing (error); saving → saved-without-attachment → saving → closed.

## Validation (first failure is focused)

| Field | Rule |
|---|---|
| Amount | present; parses for the currency; above zero (non-zero for an adjustment) |
| Category | no unresolved text |
| Date | present and valid |
| Tags | at most `MAX_TAGS` |
| Place | both coordinates, in range, when any part is filled |
| Transfer | two different accounts; both amounts |

## Category match

Input: typed text and the direction's categories. Result, in order: the category whose name or "Parent › Child" label equals the text (if only one) → the only category containing the text → unresolved.

## Command change (`addTransaction`, `updateTransaction`)

| Field | Meaning |
|---|---|
| `newPayee` | `{ id, name }`, optional; replaces `payeeId` |
| `newTags` | list of `{ id, name }`, optional; added to `tagIds` |

- Names are validated as in `createPayee` and `createTag`. An existing label with the same key is reused by the UI, as today.
- Any error rolls back the labels and the transaction together.
- The worker assigns each `id`.

## Recent categories

Same stored list per Fold, newest first. Keeps up to 8 of each direction.
