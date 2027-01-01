---
name: Cashfold
description: Personal finance that only you can read.
colors:
  envelope-emerald: "#047857"
  emerald-focus: "#059669"
  emerald-night: "#10b981"
  emerald-night-text: "#34d399"
  page: "#ffffff"
  desk: "#f4f4f5"
  ink: "#09090b"
  ink-muted: "#52525b"
  night-page: "#18181b"
  night-desk: "#09090b"
  night-ink: "#fafafa"
  night-ink-muted: "#a1a1aa"
  gain-green: "#146c2e"
  loss-red: "#b3261e"
  caution-amber: "#8a5100"
  night-gain-green: "#7ddc96"
  night-loss-red: "#ffb4ab"
  night-caution-amber: "#ffc266"
typography:
  headline:
    fontFamily: "Ubuntu, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "2rem"
  figure:
    fontFamily: "Ubuntu, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "2rem"
    fontFeature: "tnum"
  title:
    fontFamily: "Ubuntu, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: "1.5rem"
  body:
    fontFamily: "Ubuntu, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  body-touch:
    fontFamily: "Ubuntu, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  label:
    fontFamily: "Ubuntu, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1.5rem"
rounded:
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.envelope-emerald}"
    textColor: "{colors.page}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "5px 11px"
    height: "36px"
  button-outline:
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "5px 11px"
    height: "36px"
  button-plain:
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "5px 11px"
    height: "36px"
  button-danger:
    backgroundColor: "{colors.loss-red}"
    textColor: "{colors.page}"
    rounded: "{rounded.lg}"
    padding: "5px 11px"
    height: "36px"
  input:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "5px 11px"
    height: "36px"
  stat-tile:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    typography: "{typography.figure}"
    rounded: "{rounded.xl}"
    padding: "16px"
  badge:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "2px 6px"
  chip:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.full}"
    padding: "2px 4px 2px 12px"
  notice:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "14px"
  sheet:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.3xl}"
    padding: "20px"
  nav-item:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px"
---

# Design System: Cashfold

## Overview

**Creative North Star: "The Envelope Drawer"**

Money sits in clear compartments, and the state of each one can be seen at a glance. A figure tile,
a day of transactions, a budget and a collapsible section are each a compartment: a rounded outline
on a plain page, with its label, its figure and nothing competing with it. The drawer is calm and
friendly. It belongs to someone who budgets at home, not to an analyst or a bank.

The system today is the Catalyst component kit on neutral zinc, with one accent colour, the Ubuntu
typeface, thin borders and very little shadow. The confirmed direction for future work is **softer
and friendlier**: rounder, roomier and warmer than the kit's defaults. The tokens above record what
is built now; that direction guides changes and is not a licence to restyle one screen on its own.

Cashfold should never look like a banking portal (navy, dense tables, formal jargon), a crypto or
security tool (neon on black, padlocks and shields, technical read-outs), a gamified budgeting app
(mascots, confetti, streaks, emoji) or an analytics dashboard (walls of metric cards and charts
competing for attention).

**Key Characteristics:**

- Compartments drawn by thin outlines, not by shadow or fill.
- One accent colour, chosen by the person, on an otherwise neutral page.
- Exact, tabular figures with the sign written out.
- The same components in light and dark, with touch sizes below 640px.

## Colors

A neutral zinc page with a single accent and three colours that each carry one meaning.

### Primary

- **Envelope Emerald** (`envelope-emerald`, dark theme `emerald-night`): primary buttons, selected
  states, switches, progress fills, the balance line and the highlighted menu option.
- **Emerald Focus** (`emerald-focus`, dark theme `emerald-night-text`): focus outlines. The dark
  value is also the accent text colour there.

The accent is the person's choice. Emerald is the default; teal, cyan, blue, indigo, violet, pink,
orange, amber and slate each replace only the primary family (`--primary`, `--on-primary`,
`--accent-text`, `--focus`) through `data-primary`. Values live in `apps/web/src/ui/theme/palette.ts`.
White text sits on the light-theme accent; near-black text sits on the dark-theme accent.

### Neutral

- **Page** (`page`, dark `night-page`): the content panel, cards, inputs and dialogs.
- **Desk** (`desk`, dark `night-desk`): the surface behind the content panel from 1024px up.
- **Ink** (`ink`, dark `night-ink`): headings, figures and body text.
- **Muted Ink** (`ink-muted`, dark `night-ink-muted`): labels, hints, metadata and empty states.

Borders are ink at 5% to 15% opacity (white at the same strengths in dark), so they follow the
surface they sit on.

### Meaning

- **Gain Green** (`gain-green`, dark `night-gain-green`): income and positive net.
- **Loss Red** (`loss-red`, dark `night-loss-red`): expenses, negative net, destructive actions,
  errors.
- **Caution Amber** (`caution-amber`, dark `night-caution-amber`): warnings and budgets near their
  limit.

### Named Rules

**The Signed Figure Rule.** Colour never carries direction or status alone. Gains and losses keep
their sign, progress keeps its sentence, notices keep their icon and title.

**The One Accent Rule.** Only the primary family follows the person's colour. Gain, loss and caution
keep their meaning under every choice.

**The Token Rule.** Accent and meaning colours come from the CSS variables in
`apps/web/src/app/tokens.css`, never from a literal Tailwind hue.

## Typography

**Font:** Ubuntu (with `system-ui, sans-serif`), bundled locally with Latin, Cyrillic and Greek
subsets in weights 400, 500 and 700.

**Character:** one rounded, humanist family for everything. Hierarchy comes from size and weight.
The code writes `font-semibold` (600), which has no bundled file and renders at 700.

### Hierarchy

- **Headline** (700, 1.5rem, 2rem): the page title.
- **Figure** (700, 1.5rem, 2rem, tabular): the value in a stat tile.
- **Title** (700, 1rem, 1.5rem): dialog titles and subheadings. Dialog titles are 1.125rem below
  640px.
- **Body** (400, 0.875rem, 1.5rem): from 640px up. Below it, controls and text use **Body Touch**
  (1rem).
- **Label** (500, 0.75rem): badges and sidebar headings.

The desktop app sets the root size to 87.5%, which scales type, spacing and icons together.

### Named Rules

**The Tabular Money Rule.** Every amount goes through the kit's `Amount`: tabular figures, no
wrapping, a real minus sign, the currency code, and a privacy mask of the same shape.

## Layout

From 1024px up, a fixed 256px sidebar sits on the desk and the content is a rounded panel (40px
padding, content capped at 72rem). Below 1024px the sidebar becomes a drawer up to 320px wide, and a
top bar holds the menu button, the page title, the privacy switch and Add.

Screens stack vertically: 24px between groups, 16px between related blocks, 8px to 12px inside them.
Stat tiles go one, two (480px) then four across (1024px). Lists of transactions are grouped by day
under a sticky day heading with its total.

Touch targets are at least 44px on coarse pointers, through an invisible hit area rather than a
larger control. Layouts use logical properties, so they mirror right to left, and must survive text
about 40 percent longer than English.

## Elevation & Depth

Flat at rest. Depth comes from two tonal layers (desk, then page) and hairline outlines. Shadows are
small on controls and larger only on things that float above the page.

### Shadow Vocabulary

- **Control lift** (Tailwind `shadow-sm`): inside solid buttons, inputs and the selected tab, light
  theme mostly.
- **Panel** (`shadow-xs` with a 1px ring at 5%): the content panel and the mobile drawer.
- **Floating** (`shadow-lg` with a 1px ring at 10%): dialogs, sheets, menus, listboxes and the status
  message. Menus and listboxes add a 75% opaque, blurred background.

### Named Rules

**The Flat Drawer Rule.** A compartment on the page is outlined, never shadowed. If it casts
`shadow-lg`, it must be floating over something.

## Shapes

Corners grow with the size of the thing: badges 6px; buttons, inputs, nav items and disclosures 8px;
cards, notices, lists and menus 12px; dialogs 16px; the bottom sheet 24px on its top corners. Chips,
progress bars, switches and transaction markers are fully round. Borders are 1px. A dashed border
means an empty compartment.

## Components

Soft-edged, plain controls from the Catalyst-based kit. Screens import them from `@/ui/kit`.

### Buttons

- **Shape:** 8px corners, 36px tall with a mouse and 44px on touch.
- **Primary:** accent fill with an inner highlight; one per decision.
- **Outline:** 1px border, transparent fill. **Plain:** text only, for Cancel and low emphasis.
- **Danger:** loss red fill, in confirmations.
- **States:** white overlay on hover (a zinc tint for outline and plain), 2px focus outline offset
  2px, 50% opacity when disabled.

### Chips and badges

- **Chip:** a removable filter, round, ink at 5% fill, with a named remove button.
- **Badge:** a short status in its colour at 10% fill with the same colour as text.

### Cards and containers

- **Stat tile:** 12px corners, 1px outline, 16px padding: muted label, large figure, optional hint.
- **List:** one 12px outlined box with hairline dividers, rows padded 12px with a 36px round marker.
- **Disclosure:** an outlined 8px header at least 44px tall, showing a summary while closed.
- **Empty state:** dashed outline, centred icon, title, one sentence and the next action.

### Inputs and fields

- **Style:** 1px border at 10% ink, 8px corners, white (dark: white at 5%).
- **Focus:** a 2px inset accent ring on the wrapper from 640px up; below it, the global 3px outline.
- **Error:** loss red border and message. **Disabled:** 50% opacity.

### Navigation

Sidebar items are a 20px icon (24px on touch) and a label, with an ink-tinted hover and a 2px bar
beside the current one. The Add button sits at the top of the sidebar, under the Fold switcher.

### Sheet (add and edit)

A bottom-anchored panel on narrow screens and a centred dialog from 640px. The body scrolls, Save
stays in view above the keyboard, and the amount field is focused first. Expense, income and
transfer are a segmented tab control.

### Amount

The signature component. Neutral by default, coloured by sign only where asked. In privacy mode it
shows blurred zeros in the figure's own shape, and one click reveals that figure for a moment.

### Feedback

Notices are tinted boxes with an icon, a title and an optional action. A confirmation is a brief
inverted bar with a check. Progress is an 8px round bar with its status written underneath.

Motion is short and functional: 100ms for dialogs and menus, 200ms to 300ms for the switch and
drawer, and nothing when reduced motion is asked for.

## Do's and Don'ts

### Do:

- **Do** put each group of money in its own outlined compartment with a plain label.
- **Do** use the kit from `@/ui/kit` and the CSS variables for accent and meaning colours.
- **Do** write the sign, the words or the icon alongside any meaning colour.
- **Do** show amounts with `Amount`, so privacy mode covers them.
- **Do** lean softer and roomier when a change has latitude, and apply it through the kit so every
  screen moves together.

### Don't:

- **Don't** add a second accent colour or gradients.
- **Don't** shadow cards that rest on the page.
- **Don't** use emoji, mascots, confetti or streaks.
- **Don't** reach for padlock and shield imagery or neon on black to signal privacy.
- **Don't** fill a screen with competing tiles and charts; collapse the secondary ones.
- **Don't** use physical `left` or `right` utilities, inline styles (the strict CSP forbids them,
  apart from existing data-driven category colours) or fonts from a CDN.
