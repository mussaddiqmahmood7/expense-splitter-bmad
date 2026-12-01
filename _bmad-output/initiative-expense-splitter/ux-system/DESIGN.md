---
name: Expense Splitter
description: Mobile-first web app for splitting group costs. Calm fintech surface where every number shows its working. Brand-layer delta over shadcn/ui on Next.js + Tailwind.
status: final
updated: "2026-12-01"
colors:
  # Light. Unlisted shadcn tokens (popover, input, ring, card-foreground...) inherit shadcn defaults.
  background: '#FFFFFF'
  foreground: '#0F172A'
  muted: '#F1F5F9'
  muted-foreground: '#64748B'
  border: '#E2E8F0'
  primary: '#0F766E'
  primary-foreground: '#FFFFFF'
  primary-soft: '#CCFBF1'
  primary-soft-foreground: '#115E59'
  owed: '#047857'
  owe: '#B91C1C'
  pending: '#B45309'
  pending-soft: '#FEF3C7'
  pending-soft-foreground: '#92400E'
  # Dark
  background-dark: '#0B1220'
  foreground-dark: '#E2E8F0'
  muted-dark: '#162033'
  muted-foreground-dark: '#94A3B8'
  border-dark: '#1E293B'
  primary-dark: '#2DD4BF'
  primary-foreground-dark: '#0B1220'
  owed-dark: '#34D399'
  owe-dark: '#F87171'
  pending-dark: '#FBBF24'
typography:
  # Body, label and caption inherit shadcn's sans ramp (system UI stack). Two deltas only.
  amount-hero:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
    fontSize: 36px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  amount:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
    fontSize: 15px
    fontWeight: '600'
    lineHeight: '1.4'
  working:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
    fontSize: 12px
    fontWeight: '400'
    lineHeight: '1.4'
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  full: 9999px
spacing:
  # Tailwind 4-based scale inherited. Named deltas only.
  gutter-mobile: 16px
  gutter-desktop: 24px
  tap-target: 44px
  content-max: 640px
components:
  button-primary:
    background: '{colors.primary}'
    foreground: '{colors.primary-foreground}'
    radius: '{rounded.md}'
    height: '{spacing.tap-target}'
  balance-hero:
    owed-color: '{colors.owed}'
    owe-color: '{colors.owe}'
    settled-color: '{colors.muted-foreground}'
    type: '{typography.amount-hero}'
  money-row:
    background: '{colors.muted}'
    radius: '{rounded.md}'
    amount-type: '{typography.amount}'
    working-type: '{typography.working}'
    working-color: '{colors.muted-foreground}'
  status-chip-pending:
    background: '{colors.pending-soft}'
    foreground: '{colors.pending-soft-foreground}'
    radius: '{rounded.full}'
  status-chip-confirmed:
    background: '{colors.primary-soft}'
    foreground: '{colors.primary-soft-foreground}'
    radius: '{rounded.full}'
  group-avatar:
    radius: '{rounded.lg}'
    size: '{spacing.tap-target}'
---

## Brand & Style

Expense Splitter is a ledger people trust. The look follows banking apps: clean white, one teal brand colour, soft grey cards. One idea comes from paper receipts: **money is set in monospace and every share shows its working** (`120.00 ÷ 3 = 40.00 each`). Trust comes from showing the arithmetic, not from decoration.

The system is a brand-layer delta over shadcn/ui. Button, Card, Dialog, Sheet, Tabs, Toast, Avatar, DropdownMenu and Input are used as shipped; this file only records what differs. [ASSUMPTION: shadcn/ui + Tailwind. These are new dependencies and need the human's approval in the setup story before they are added.]

## Colors

All text pairs below pass WCAG AA (4.5:1) on their surface, light and dark (checked 2026-12-01).

- **Primary teal (`#0F766E` / dark `#2DD4BF`)**: primary buttons, active tab, links, focus ring. 5.5:1 on white. Never used for money amounts.
- **Owed green (`#047857` / dark `#34D399`)**: an amount someone owes *you*. Only on money.
- **Owe red (`#B91C1C` / dark `#F87171`)**: an amount *you* owe. Only on money. Not used for errors; errors use shadcn `destructive`.
- **Pending amber (`#B45309`, chip `#FEF3C7` on `#92400E`)**: a settlement waiting for the receiver to confirm (INV-6). Nothing else.
- **Primary soft (`#CCFBF1` on `#115E59`)**: confirmed chip, selected participant.
- **Neutrals**: shadcn slate. `muted` cards, `muted-foreground` for the working line and metadata.
- Colour is never the only signal: owed and owe amounts always carry the words "you are owed" or "you owe" (see `EXPERIENCE.md#accessibility-floor`).

## Typography

The sans ramp (body 15px, label 13px, caption 12px) is inherited from shadcn on the system UI stack, so no web font is loaded. Two deltas:

- **`amount-hero` (36px mono bold)**: the one big balance at the top of a group or the dashboard. Once per screen.
- **`amount` / `working` (15px / 12px mono)**: every money figure in lists, and the arithmetic line under it. Tabular digits so columns line up to the cent.

## Layout & Spacing

Mobile first. One column inside `content-max` (640px), even on desktop, because the content is lists of money rows rather than wide tables. Gutters 16px mobile, 24px from `md` (768px). Every tappable control is at least 44px tall.

## Elevation & Depth

Flat. Cards separate by `muted` fill, not shadow. The only shadows are shadcn's Sheet and Dialog.

## Shapes

`rounded.md` (10px) for buttons, inputs and money rows; `rounded.lg` (14px) for sheets, dialogs and the group emoji avatar; `rounded.full` only for status chips.

## Components

- **Balance hero**: label line ("You are owed" / "You owe" / "All settled") above an `amount-hero` figure in owed, owe or muted colour. Tapping it opens "Why is my balance this?".
- **Money row**: `muted` card. Left: description and who paid. Right: `amount`. Below: the `working` line. Deleted rows show struck-through text and a "Deleted" label (INV-4).
- **Status chip**: pill. Pending (amber) or Confirmed (teal soft). Rejected uses shadcn `destructive` outline.
- **Group avatar**: the group's emoji on its cover colour, `rounded.lg`, 44px.
- **Button (primary)**: teal fill, 44px high, full width at the bottom of forms on mobile.

## Do's and Don'ts

| Do | Don't |
|---|---|
| Set every money figure in mono with two decimals | Show a rounded or abbreviated amount ("€46", "1.2k") |
| Show the working line under every split | Show a share without saying how it was computed |
| Use green and red only on money, always with words | Use red for errors or green for success toasts |
| One `amount-hero` per screen | Several competing big numbers |
| Inherit shadcn for every component not listed here | Restyle shadcn components to "make them pop" |
