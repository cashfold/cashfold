# Feature Specification: Fast and Safe Entry in the Add Sheet

**Feature Branch**: `023-add-sheet-fast-entry`

**Created**: 2027-01-01

**Status**: Draft

**Input**: User description: "using this documents: PRODUCT.md, DESIGN.md, .impeccable/design.json, apps/web/.impeccable/critique/2027-01-01T15-22-18Z__src-ui-transactions-addsheet-tsx.md write a specs"

**Sources**: [PRODUCT.md](../../PRODUCT.md) (who it is for, "recording comes first"), [DESIGN.md](../../DESIGN.md) and [design.json](../../.impeccable/design.json) (visual system), and the [add-sheet design critique](critique.md) (21 of 40, 44 findings). `F1` to `F44` below are the finding numbers in that critique.

## Clarifications

### Session 2027-01-01

- Q: When someone switches between Expense, Income and Transfer, what happens to details the new tab does not have? → A: Everything is remembered while the sheet is open and restored on switching back, with a separate category for Expense and for Income. Save records only what the visible tab shows.
- Q: Which categories appear as one-tap choices when the sheet opens? → A: The 4 most recently used in the current direction; the rest are in the full list.
- Q: What happens when only part of a category name is typed and nothing is picked? → A: It is used only if exactly one category matches, and is shown in the field. Otherwise the text is kept and Save stops with a message.
- Q: Does a half-filled entry survive the app locking itself? → A: No. It is lost on lock, as a stated exception to not losing typed input.
- Q: How much of this spec is planned and built now? → A: All seven stories, delivered as several pull requests in priority order.

## User Scenarios & Testing *(mandatory)*

The add sheet is the one place a transaction or transfer is entered or edited. The most frequent job in the product is recording a purchase soon after making it, usually on a phone. When fast entry competes with another goal, fast entry wins.

### User Story 1 - Record a purchase on a phone in four steps (Priority: P1)

A person leaves a shop, opens Add, types the amount straight away on a number keypad, taps one of their usual categories and saves.

**Why this priority**: It is the main job of the product. Today the amount is not ready to type, the keyboard shows letters, and the category control does not open on tap, so a categorised entry takes six interactions.

**Independent Test**: On a phone-sized touch screen with at least one account and some past entries, record an expense with a category and count the interactions.

**Acceptance Scenarios**:

1. **Given** a phone, **When** the person taps Add, **Then** the amount is focused and its keypad is open without a further tap.
2. **Given** the amount is focused, **When** the keypad opens, **Then** it shows digits, and the operators for sums and the app language's decimal mark are one tap away.
3. **Given** past entries with categories, **When** the sheet opens, **Then** the 4 most recently used categories for that direction are offered as one-tap choices.
4. **Given** the category control, **When** the person taps it, **Then** the list of categories opens.
5. **Given** the category list, **When** it is shown, **Then** each category appears once, only the chosen one is marked as chosen, recently used ones come first, the rest are grouped, and "No category" is last.
6. **Given** the on-screen keyboard is open, **When** the person looks for Save, **Then** it is visible above the keyboard.
7. **Given** the sheet is open, **When** the person looks at it, **Then** the amount is visibly the most prominent value.
8. **Given** the sheet is still loading, **When** it is shown, **Then** Save cannot be used.

---

### User Story 2 - Nothing I type is lost or dropped without my say (Priority: P1)

Whatever a person has typed is either saved as they see it, or they are told why not. Closing the sheet with unsaved input always asks first, however they close it.

**Why this priority**: Silent loss destroys trust in the record. Today a typed category or new payee can vanish on save, a tab switch turns off the discard warning, and the Back gesture throws the entry away.

**Independent Test**: Fill a form, then in turn use Back, switch tabs and close, and save with a half-typed category and a new payee.

**Acceptance Scenarios**:

1. **Given** typed category text that matches exactly one category, or is a category's full name, **When** the person leaves the field or saves, **Then** that category is shown in the field and saved.
2. **Given** typed category text that matches no category, or several and is no category's full name, **When** the person saves, **Then** nothing is saved, the field says a category must be picked or the text cleared, and the text is kept.
3. **Given** a new payee or tag typed but not picked from the list, **When** the person saves, **Then** it is saved with the transaction.
4. **Given** unsaved input, **When** the person switches between Expense, Income and Transfer and then closes, **Then** they are asked before anything is discarded.
5. **Given** a category, payee, tags or attachment on a new expense or income, **When** the person switches to another tab and back, **Then** they are all still there, and Expense and Income each keep their own category.
6. **Given** details entered on a tab that is no longer visible, **When** the person saves, **Then** only what the visible tab shows is recorded.
7. **Given** unsaved input in a new or an edited entry, **When** the person uses the Back button or gesture, **Then** they are asked before anything is discarded.
8. **Given** the discard question, **When** it appears on any device, **Then** it asks about discarding the changes (not deleting the transaction) and "Keep editing" is the focused choice.
9. **Given** a save in progress, **When** the person tries to cancel, **Then** they cannot.
10. **Given** the sheet was closed, **When** the person uses Back once, **Then** they leave the current screen, with no press that does nothing.

---

### User Story 3 - One save makes exactly one record, and I can see that it did (Priority: P1)

Saving records the entry once, even when an attachment fails, and confirms what was saved without getting in the way of the next entry.

**Why this priority**: A duplicated transaction makes balances and budgets wrong, and the person may not notice.

**Independent Test**: Make an attachment fail, save again, and count the records. Then record two entries in a row.

**Acceptance Scenarios**:

1. **Given** the transaction was saved but its attachment failed, **When** the person saves again, **Then** the same transaction is updated and no second one is created.
2. **Given** an attachment that cannot be read, **When** the person saves, **Then** they are told in plain words and the sheet stays usable.
3. **Given** a save that fails, **When** it fails, **Then** no new payee or tag is left behind.
4. **Given** a successful save, **When** the confirmation appears, **Then** it names what was saved (kind, amount, and category or account), hides the amount in privacy mode, and covers no control of a sheet opened next.
5. **Given** the transaction was saved but its file was not attached, **When** the person closes the sheet, **Then** they are told the transaction is saved and the file is not, and can close or keep editing.

---

### User Story 4 - See what is wrong, where it is wrong (Priority: P2)

A person who cannot save is taken to the field that needs attention and told what to do.

**Why this priority**: Today the message can be off screen, so Save seems to do nothing.

**Independent Test**: Save with each field missing or invalid on a short phone screen.

**Acceptance Scenarios**:

1. **Given** an invalid field that is out of view, **When** the person saves, **Then** the sheet scrolls to it, focuses it and shows the message beside it.
2. **Given** a field with a message, **When** a screen reader reaches that field, **Then** it announces the field as invalid and reads the message.
3. **Given** an empty amount, **When** the person saves, **Then** the message is "Enter an amount" or its equivalent.
4. **Given** the person is still typing an amount or sum, **When** it is incomplete, **Then** no error is shown until they leave the field or save.
5. **Given** a wrong decimal or grouping mark, **When** the message appears, **Then** it names the mark to use.
6. **Given** a cleared date, **When** the person saves, **Then** the app's own message appears, in the app's language, and not the browser's bubble.
7. **Given** the step that asks for a missing exchange rate, **When** it is shown, **Then** the person can go back to the entry with everything they typed.

---

### User Story 5 - A transfer behaves like the rest of the sheet (Priority: P2)

Moving money between two accounts keeps what was already entered, starts from the usual account and explains itself.

**Why this priority**: Transfers are less frequent than expenses, but today they lose input and can be a dead end.

**Independent Test**: Start an expense, switch to Transfer and back; then open Transfer with one account and with two.

**Acceptance Scenarios**:

1. **Given** an amount, date, account and note, **When** the person switches to Transfer and back, **Then** all are still there; the chosen account is the "from" account.
2. **Given** a new transfer, **When** it opens, **Then** "from" is the account last used.
3. **Given** only one account, **When** the person chooses Transfer, **Then** they are told a transfer needs two accounts and can go to add one.
4. **Given** the person chooses the Transfer tab, **When** it appears, **Then** focus does not jump into the middle of the form; the amount comes first.
5. **Given** a transfer, **When** the sheet is titled, **Then** the title says transfer, for both new and edit.
6. **Given** a hint about the transfer, **When** its cause is resolved, **Then** the hint goes away, and no text refers to anything that is not on the sheet.

---

### User Story 6 - Get started and get there from anywhere (Priority: P2)

A first-time user who presses Add can act on what they see, a frequent user can open the sheet from the keyboard, and no text misleads about where data goes.

**Why this priority**: The first Add can currently end in a sheet with no button, and the browser app has no shortcut for the most frequent job.

**Independent Test**: Press Add with no account; use the keyboard shortcut from several screens; read the place hint.

**Acceptance Scenarios**:

1. **Given** no account, **When** the person opens the sheet, **Then** it offers to add an account and to close.
2. **Given** any signed-in screen in the browser with no field focused and no dialog open, **When** the person presses N, **Then** a new expense opens, and the shortcut is listed in keyboard help.
3. **Given** the place field, **When** its hint is read, **Then** it says the place is encrypted on the device and syncs with the transaction, and does not say it stays on this device only.

---

### User Story 7 - Usable by everyone, and consistent (Priority: P3)

The sheet is readable, reachable by keyboard and touch, and uses the same controls and text sizes as the rest of the app.

**Why this priority**: These do not block recording for most people, but they are required by the product's WCAG 2.2 AA commitment and its design system. Placeholder contrast (F13) is the most serious and ships with P2 work.

**Independent Test**: Check the sheet in light and dark themes, on touch and with a keyboard only, in English, Ukrainian and Polish.

**Acceptance Scenarios**:

1. **Given** the dark theme, **When** any placeholder is shown, **Then** its contrast is at least 4.5:1.
2. **Given** a touch screen, **When** the person uses tabs, list arrows, switches or attachment controls, **Then** each target is at least 44 by 44 pixels.
3. **Given** the Expense, Income and Transfer tabs, **When** a screen reader or keyboard user moves to the content, **Then** the content is identified as belonging to the selected tab.
4. **Given** the footer on a phone, **When** the person moves through it with a keyboard, **Then** focus follows the order shown on screen.
5. **Given** a phone, **When** "More details" is closed, **Then** its title is on one line and its summary is readable in full in all three languages.
6. **Given** the attachment field, **When** it is shown, **Then** it uses the app's button and text styles, and its wording is in the app's language.

### Edge Cases

- Back is used while the discard question is already open: it keeps editing and discards nothing.
- The page is reloaded or the tab closed with unsaved input: the browser's usual leave warning applies where the browser allows it. No draft is stored.
- The app locks while the sheet is open: the unsaved entry is discarded without a question. This is the one exception to User Story 2.
- After the app locks with an existing transaction open, one Back press may do nothing. This is accepted.
- The Fold is switched from the desktop menu with unsaved input: the person is asked to discard first, and keeping the entry keeps the Fold.
- The Fold is removed while the sheet is open: the entry is discarded, since there is nowhere to save it.
- A recent category was deleted, or belongs to the other direction: it is not offered.
- No past entries: no recent choices are shown and no empty space is left for them.
- Typed category text is the full name of one category and part of another's: the full-name match is used.
- Two categories have the same name under different parents and only the name is typed: Save stops until one is picked.
- The attachment fails again on retry: still one transaction, and the person can save it without the attachment.
- Save is pressed or Enter repeated quickly: one record.
- Right-to-left layout and text 40 percent longer than English: nothing overlaps or is cut off.
- A device without an on-screen keyboard: typing an amount, including sums, works as it does today.

## Requirements *(mandatory)*

### Functional Requirements

#### Fast entry

- **FR-001**: Opening a new entry MUST focus the amount, and on touch devices MUST open its keyboard as part of the same tap. (F1)
- **FR-002**: Amount fields in the sheet MUST present a decimal keypad with the operators needed for sums available without switching away from it. Sums MUST keep working as specified in [020](../020-math-in-amounts/spec.md). (F2)
- **FR-003**: The amount MUST be the most prominent value in the sheet. (F26)
- **FR-004**: The sheet MUST offer the 4 most recently used categories of the current direction (all of them if fewer) as one-tap choices, and use of one direction MUST NOT push the other's out of memory. The category control MUST open its list on tap or click. (F3)
- **FR-005**: The category list MUST show each category once, mark only the chosen one, put recently used first, group the rest, and put "No category" last. (F14, F15)
- **FR-006**: Save MUST stay visible above the on-screen keyboard. (F27)
- **FR-007**: Focus MUST move to the amount only when the sheet opens, not when the person changes tabs. (F28)
- **FR-008**: Save MUST be unavailable while the sheet is loading. (F42)

#### No silent loss

- **FR-009**: Typed category text MUST resolve to a category only when exactly one matches or it is a category's full name, and that category MUST be visible before saving. Otherwise Save MUST stop with a message and keep the text. It MUST NOT be dropped. (F4)
- **FR-010**: A typed payee or tag MUST be saved even if it was not picked from the list. (F5)
- **FR-011**: While the sheet is open, tab changes MUST keep everything entered and the fact that it is unsaved. Expense and Income MUST each keep their own category. Save MUST record only what the visible tab shows. (F6)
- **FR-012**: Every way of closing (Cancel, Escape, backdrop, Back button or gesture) MUST ask before discarding unsaved input, for new and edited entries alike. Locking the app is not a way of closing: it discards the entry, and nothing of it MUST be kept. (F7, F18)
- **FR-013**: The discard question MUST speak of discarding changes and MUST focus "Keep editing" on every device. When the transaction is already saved and only its file is not attached, closing MUST say that instead. (F22, F40)
- **FR-014**: Closing MUST NOT leave a history step that does nothing. (F41)
- **FR-015**: Cancel and other ways of closing MUST be unavailable while a save is in progress. (F34)
- **FR-039**: An entry in progress belongs to the Fold it was opened in. Switching Fold with unsaved input MUST ask first, and an entry MUST NOT be saved into another Fold.

#### Saving

- **FR-016**: One entry MUST produce at most one transaction or transfer, including when the person retries after an attachment failure. (F8)
- **FR-017**: A file that cannot be read or attached MUST produce a plain message and leave the sheet usable. (F8)
- **FR-018**: A failed save MUST NOT leave behind newly created payees or tags. (F35)
- **FR-019**: The confirmation MUST name the kind, amount and category or account, respect privacy mode, and not cover the controls of the sheet. (F16, F33)

#### Messages

- **FR-020**: Each validation message MUST appear at its field, be tied to it for assistive technology, and the first one MUST be scrolled into view and focused. (F9, F10)
- **FR-021**: An empty amount MUST ask for an amount; a wrong mark MUST name the right one; nothing MUST be flagged while the person is still typing. (F11, F12)
- **FR-022**: A missing date MUST be reported by the app, not by the browser. (F36)
- **FR-023**: The exchange-rate step MUST offer a way back that keeps the entry. (F30)

#### Transfers

- **FR-024**: Amount, date, account and note MUST be shared across tabs; the account is the "from" account of a transfer. (F17)
- **FR-025**: A new transfer MUST start from the last-used account. (F24)
- **FR-026**: With fewer than two accounts, Transfer MUST explain why and offer to add an account. (F23)
- **FR-027**: Transfer titles MUST say transfer; hints MUST clear once resolved; copy MUST NOT point to things that are not on the sheet. (F20, F29, F31)

#### Starting out and shortcuts

- **FR-028**: With no account, the sheet MUST offer to add one and to close. (F25)
- **FR-029**: The browser app MUST open a new expense on the N key (the same physical key on non-Latin keyboard layouts) when no field is focused and no dialog is open, and list it in keyboard help. It MUST NOT change the desktop app's existing shortcuts. (F19)
- **FR-030**: The place hint MUST state truthfully that the place is encrypted and syncs with the transaction. (F21)

#### Accessibility and consistency

- **FR-031**: Placeholders MUST meet 4.5:1 contrast in both themes. (F13)
- **FR-032**: Touch targets MUST be at least 44 by 44 pixels on coarse pointers. (F38)
- **FR-033**: Tabs MUST be linked to their content, and focus order MUST match visual order. (F39, F43)
- **FR-034**: "More details" MUST not wrap or truncate its text on phones; the attachment control and text sizes MUST follow the design system. (F32, F37, F44)

#### Constraints on all of the above

- **FR-035**: New and changed text MUST exist in English, Ukrainian and Polish, and layouts MUST work right to left.
- **FR-036**: Controls MUST come from the shared component kit and follow [DESIGN.md](../../DESIGN.md). A change to a shared control MUST apply on every screen that uses it, without breaking that screen.
- **FR-037**: Nothing about an entry MUST leave the device unencrypted, and every behaviour here MUST work offline.
- **FR-038**: Existing transactions MUST keep their meaning. This feature changes how entries are made, not what is recorded.

### Key Entities

- **Entry in progress**: what is typed in the open sheet (kind, amount, account, category, date, payee, tags, note and other details). It includes values on tabs that are not visible, and exists only while the sheet is open.
- **Transaction / Transfer**: the saved record. Its shape does not change.
- **Recent choices**: the accounts and categories a person has used lately, used to fill in defaults and offer one-tap categories.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a phone, a person whose category is among the four offered records a categorised expense in four interactions (Add, type the amount, tap a category, Save), down from six.
- **SC-002**: On a phone, the amount can be typed immediately after tapping Add in 100% of openings on both iOS and Android.
- **SC-003**: In tests of every close path (Cancel, Escape, backdrop, Back) on new and edited entries, unsaved input is never discarded without a question.
- **SC-004**: In tests with typed but unpicked category, payee and tag, 0 values are dropped without a message.
- **SC-005**: In tests with failed and retried saves, each entry yields exactly one record and no orphan payees or tags.
- **SC-006**: 100% of validation failures leave the message visible on screen beside its field.
- **SC-007**: The sheet has no WCAG 2.2 AA failures in either theme, including placeholder contrast, and no touch target under 44 pixels.
- **SC-008**: A repeat of the design critique finds none of the 8 P1 findings and scores at least 30 of 40 (today 21).

## Assumptions

- All 44 findings are in scope of one plan, delivered as several pull requests in priority order: the 8 P1 findings first (User Stories 1 to 3, F1 to F8). Each pull request has one purpose.
- Unsaved input is protected by asking, not by storing drafts, so that nothing new is written to the device.
- Tapping a category chip chooses the category; it does not save.
- How often a category is used is not counted. This narrows the critique's suggestion for F15, which was to add frequent categories.
- Date, account and the three tabs stay visible. Rearranging the sheet or restyling the app is out of scope, and the "softer and friendlier" direction in DESIGN.md is not applied to this screen alone.
- No "save and add another" action is added; it is not among the findings.
- The shortcut key is N, following the critique.
- Syncing of place name and coordinates was confirmed in the current record definition, so only the hint changes, not the behaviour.
- F8, F18 and F27 were found by reading code only, and tag loss (part of F5) was not tested. Each should be reproduced before it is fixed.
- The critique did not check real devices, WebKit, Firefox, screen reader output, Ukrainian, Polish or right-to-left. Verification of this feature must cover them.
