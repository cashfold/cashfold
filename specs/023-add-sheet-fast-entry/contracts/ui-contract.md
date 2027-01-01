# UI Contract

What tests and later work may rely on.

## Opening and closing

| Trigger | Result |
|---|---|
| Add button, `?new=expense\|income\|transfer`, N (browser), primary+N (desktop) | Sheet opens; amount focused (pointer devices and touch) |
| Edit a row | Sheet opens with its own history entry |
| Cancel, Escape, backdrop, Back, leaving the screen | Clean: closes. Dirty: asks; focus on "Keep editing" |
| Reload or tab close while dirty | Browser's leave warning |
| Lock | Sheet and draft discarded, no question |
| Saved, file not attached, then close | Says the transaction is saved; offers close or keep editing |
| Switch Fold (desktop menu) | Clean: closes the sheet, then switches. Dirty: asks; switches only on discard. During a save: ignored |
| Fold removed | Sheet and draft discarded |
| Save in progress | Every close path ignored |

## Keys

N (matched by character, or by physical key on non-Latin layouts) opens a new expense only when: browser (not desktop), unlocked and not covered, no modifier, no input, textarea, select or editable element focused, no dialog open.

## Controls and accessible names

- Category chips: a labelled group of toggle buttons (`aria-pressed`), at most 4, named by the category.
- Operator row: buttons with spoken names ("plus", "minus", "times", "divide", brackets, decimal mark); shown only on coarse pointers.
- Each error: `aria-invalid` on the field and the message in `aria-describedby`.
- Tabs: each tab controls a tab panel holding the form.
- Attachment: a kit button that opens the file chooser, with the chosen name shown as text.

## Messages (all in en, uk, pl)

- New: enter an amount; use this decimal mark; pick a category or clear the text; discard your changes; saved with kind, amount and place or account (and without amount); transfer titles; needs two accounts; add account; operator names; N shortcut.
- Changed: place hint (encrypted, syncs with the transaction); transfer copy that refers to missing things.

## Layout

- Below 640px: footer stacked in document order, Save last and above the keyboard.
- Targets at least 44 by 44 on coarse pointers. Placeholders at least 4.5:1 in both themes.
