---
title: "Expense Splitter: system experience"
status: final
updated: "2026-12-01"
sources:
  - _bmad-output/initiative-expense-splitter/prd-expense-splitter.md
  - _bmad-output/brief-expense-splitter.md
---

# Expense Splitter: system experience

How the product behaves across every epic. Visual tokens live in [DESIGN.md](DESIGN.md). If a mockup and this file disagree, this file wins. Screen details for a single epic belong in that epic's own UX run.

## Information architecture

Form factor: mobile-first responsive web, one column, from 360px wide. No native app.

| Surface | Route | Epic | Purpose |
|---|---|---|---|
| Dashboard | `/` | E06 (a group list until then) | You owe / you're owed across groups, list of groups |
| New group | `/groups/new` | E02 | Name, emoji, cover colour, currency |
| Group | `/groups/[id]` | E02–E05 | Balance hero, tabs: **Expenses**, **Balances**, **Activity** |
| Add / edit expense | sheet over Group | E03 | Amount, description, payer, date, participants |
| Why is my balance this? | sheet over Group | E04 | Every expense and confirmed payment behind your balance |
| Settle up | `/groups/[id]/settle` | E05 | Fewest-payments plan, record payment, confirm or reject |
| Members | `/groups/[id]/members` | E02 | Members, roles, invite link (after E01), remove |
| Join | `/join/[token]` | E01, E02 | View a group from an invite, then sign up to act |
| Sign in / profile | `/signin`, `/me` | E01 | Accounts. A seeded dev user stands in until E01 (OQ-5) |

Navigation: a top bar with back arrow and title. No bottom tab bar while there are only two top-level places (Dashboard, Group). The Group screen has one floating primary action, **Add expense**. At most one sheet open at a time; a confirm dialog may sit on top of a sheet, nothing deeper.

## Component patterns

- **Money input**: numeric keyboard (`inputmode="decimal"`), the group's currency symbol shown and fixed (INV-7). Converts to integer cents on submit; rejects zero, negative and more than two decimals at the field (INV-8).
- **Live split preview**: while typing an amount, each included participant shows their share and the working line updates. Remainder cents go to participants in a fixed order and are shown ("+0.01 to Sam") so the total always matches (INV-1).
- **Participant picker**: all members on by default; tap to leave someone out. At least one participant is required.
- **Destructive actions** (delete expense, remove member, reject payment) ask once in a dialog that names the thing and the amount. Delete is soft (INV-4), so the dialog says "It stays in history".
- **Blocked actions explain themselves**: removing or leaving with a non-zero balance (INV-5) is disabled with the reason and the amount ("Settle €12.40 first").
- **Version conflict**: if someone else edited the expense first, show both versions and let the user choose. Never overwrite silently.

## State patterns

| State | Rule |
|---|---|
| Empty | One line of plain words plus the next action. New group: "No expenses yet" + **Add expense**. |
| Loading | Skeleton rows the shape of money rows. Never a spinner over a whole screen. Balances never show a stale number as current. |
| Saving | Button shows "Saving…" and is disabled. The new row appears only after the server confirms, so balances never show unsaved money. |
| Error | Inline under the field for validation; a toast with **Retry** for network failures. Form input is kept. |
| Offline | A banner "You're offline. Changes can't be saved." Read-only views stay readable. No offline queue in the first release. |
| Permission | Not a member (INV-2): a plain "You don't have access to this group" page, never a partial view. |
| Pending | Settlements awaiting confirmation show the amber Pending chip and do not change balances (INV-6). |
| All settled | Balance hero reads "All settled" in muted colour. No confetti. |

## Interaction and microcopy

**Voice:** plain, friendly, exact. Short sentences, no jokes about debt, no blame.

- Say "You owe Sam €12.40", not "Outstanding liability" or "Priya is in debt".
- Buttons are verbs: **Add expense**, **Record payment**, **Confirm**, **Reject**.
- Errors say what to do: "Enter an amount above 0.00".
- Amounts always have the currency symbol and two decimals.
- Times shown in the viewer's local time, relative when under 7 days ("2h ago") (INV-9).
- Never shame people who owe: no public rankings, no red badges on other people's names.

## Accessibility floor

Target WCAG 2.2 AA. [ASSUMPTION: AA chosen as the sensible default for a public web app; no formal requirement was given.]

- Text contrast at least 4.5:1 (all `DESIGN.md` pairs checked).
- Owed and owe are never conveyed by colour alone; the words "you owe" or "you are owed" always appear.
- Tap targets at least 44×44px.
- Full keyboard use with visible focus ring in `primary`; sheets trap focus and return it on close.
- Money read by screen readers as words ("12 euros 40 cents"), and the working line has an accessible label.
- Respect `prefers-reduced-motion`: sheet slides become fades.

## Key flows

**Sam logs the team lunch (UJ-1).**
1. Sam opens the dashboard, taps **New group**, enters "Team lunch", 🍜, EUR.
2. Sam adds Priya, Alex and Jo on Members.
3. Sam taps **Add expense**, types 60.00, "Lunch", payer Sam, and leaves Jo out.
4. The live preview shows `60.00 ÷ 3 = 20.00 each`.
5. **Climax:** Sam saves; the balance hero changes to "You are owed €40.00" within a second.
- Failure: amount 0 or "60.001" is rejected at the field. Network fails: toast with Retry, form kept.

**Priya checks her balance (UJ-2).**
1. Priya opens Team lunch and sees "You owe €23.40".
2. She taps the number; "Why is my balance this?" opens.
3. **Climax:** she sees three lunches and one payment, each with its working, summing to exactly 23.40.
- Failure: an expense deleted later shows struck through as "Deleted" and is not counted.

**Sam settles the month (UJ-3).**
1. Sam opens **Settle up** and sees the fewest-payments plan.
2. Priya records "Paid Sam €23.40"; it shows **Pending** for both of them.
3. Sam taps **Confirm**. **Climax:** balances update and the group reads "All settled".
4. Every step appears in Activity.
- Failure: Sam taps **Reject**; Priya sees "Sam didn't confirm this payment" and the balance is unchanged.

**A new teammate joins (UJ-4).**
1. They open the invite link and see the group name, emoji and members (read only).
2. They tap **Join**, sign up, and land in the group owing nothing.
- Failure: revoked or used link shows "This invite no longer works. Ask Sam for a new one."
