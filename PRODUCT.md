# Product

<!-- impeccable:product-schema 1 -->

This record covers the web app (`apps/web`) and the desktop app (`apps/desktop`), which is an
Electron shell around the same screens.

## Platform

web

## Users

The primary user is an everyday budgeter: someone who wants a clear app for expenses and budgets.
Privacy is a welcome bonus for them rather than the reason they came, they should not need to
understand cryptography, and key handling has to be very gentle.

Their most frequent job is recording a purchase soon after making it, before they forget. After that
they review and correct past entries, check where they stand, and plan with budgets, schedules and
goals.

The product also serves people who share a Fold with family or others (as owner, editor or viewer)
and people who run their own relay. Design trade-offs favour the everyday budgeter.

## Product Purpose

Cashfold tracks accounts, transactions, envelope budgets, recurring schedules and savings goals,
encrypted on the person's own devices, usable offline and synced through a relay that cannot read
the data.

Success in daily use means entry is fast enough that people keep doing it. When fast entry competes
with another goal, fast entry wins.

## Positioning

Personal finance that only you can read. Everything is encrypted on the device before it leaves it,
the relay stores ciphertext and a little routing data, and the app has no analytics, third-party
scripts or bank connection.

## Operating Context

- Runs in a browser, as an installable web app, and as a desktop app for Windows, macOS and Linux.
- Used on phone-sized and desktop-sized viewports, with touch or keyboard.
- Works without a relay, on one device. A relay only keeps devices in step.
- A new account comes with a Secret Key and an Emergency Kit to keep safe. Losing the password and
  Secret Key with no Recovery Key means nobody can recover the data.
- Transactions are typed in or imported from CSV files. No bank feed delivers them.
- Often used in public, which is why privacy mode hides amounts on screen.

## Capabilities and Constraints

- **Ledger:** accounts, categories, payees, tags, transactions and transfers in any currency,
  exchange rates, attachments, CSV import and export.
- **Planning:** envelope budgets with a rollover policy, recurring schedules with projected balances,
  savings goals.
- **Sharing and sync:** several devices, shared Folds with roles, key rotation when someone is
  removed.
- **Protection and recovery:** Argon2id and SRP sign-in, encrypted local database, Emergency Kit,
  optional Recovery Key, encrypted backups, optional quick unlock.
- **Terms:** Fold (an isolated ledger such as Personal or Family), Secret Key, Emergency Kit,
  Recovery Key, relay.
- **Technical:** client-only static export with a strict Content-Security-Policy; no third-party
  scripts, CDN fonts, analytics or session replay; local functions never wait on the network; money
  is exact integer minor units.
- **Bank connections** are excluded by design, because a feed would need readable transactions on a
  server.
- **Release state:** pre-1.0. Screens and data formats can still change between 0.x releases.

The project constitution (`.specify/memory/constitution.md`) prevails over this file on technology
and privacy.

## Brand Commitments

Future design work keeps:

- the **Catalyst-based component kit** in `apps/web/src/ui/kit` as the component structure;
- the **Ubuntu typeface**, bundled locally.

The name "Cashfold", the logo mark in `assets/logo` and the emerald default colour are current, but
a redesign may change them. Being able to choose the accent colour is a product feature and stays.

## Evidence on Hand

- Logo files in `assets/logo` and a social preview in `assets/social`. The files in
  `assets/screenshots` are placeholders, not real screenshots.
- Product copy in the message catalogues (`apps/web/src/ui/i18n/messages`) and the README.
- Feature specs in `specs/`, design and privacy documents in `docs/`.
- No testimonials, user research, usage metrics, press or case studies. Do not invent any.

## Product Principles

1. **Recording comes first.** Adding a transaction is short and reachable from anywhere; optional
   detail waits until asked for.
2. **Money in front, privacy in the background.** Daily screens are about money. Privacy is explained
   plainly at the moments it matters: sign-up, recovery, sharing and sync.
3. **Plain words, gentle keys.** A person who knows nothing about encryption can keep their account
   safe and knows what cannot be undone.
4. **Disclose progressively, remove nothing.** Screens show what most people need; the rest is one
   deliberate step away.
5. **The device is enough.** Every local function works offline and the numbers are exact.

## Accessibility & Inclusion

- WCAG 2.2 AA, checked in CI.
- Keyboard operable with visible focus.
- English, Ukrainian and Polish; layouts survive text about 40 percent longer than English and stay
  right-to-left safe.
- Colour is never the only cue, including for gain and loss.
- Privacy mode hides amounts visually and from screen readers.
