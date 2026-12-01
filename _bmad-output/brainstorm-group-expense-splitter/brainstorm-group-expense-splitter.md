---
topic: Group expense splitting web app
status: complete
source: brainstorming session (autonomous; user picked scope)
---

# Intent: Group Expense Splitter

## Topic and goal
A mobile-first web app that helps friends, flatmates and office teams split shared costs simply and fairly, and settle who owes whom in the fewest payments.

## Core value insights
- **Trust and transparency**: every balance must be explainable and add up to the cent. "Show the formula", "why is my balance this?" and the activity log are one idea: transparency.
- **Cent-exact money**: integer minor units everywhere, never floats. Remainder cents are assigned deterministically so totals always add up.
- **Speed of logging**: it decides adoption more than feature count. Logging an expense needs amount, description and payer, with smart defaults (target: under 10 seconds).
- **Closure**: settle-up with receiver confirmation turns balances into closure ("all settled" is the goal state of every group).

## Scope decisions (MoSCoW, made by the user)
- **Must (v1)**: accounts; groups and members (invite link, owner/member roles, archive); expenses with equal split, exclude participants, edit/delete; balances with breakdown, integer cents; settle-up (minimum-transactions plan, record payment, receiver confirms); activity feed; personal dashboard.
- **Should**: edit history per expense, categories and filters, search, CSV export, reminder digest.
- **Could**: receipts, recurring expenses, multi-currency, group stats.
- **Won't (v1)**: in-app payments, offline mode, admin panel, leaderboard, itemised bill split.

## Explicit decision (user)
Unequal splits (percent / exact amounts / shares) are **out of v1**. They arrive later as a change request through the BMAD change flow.

## Design constraint (coach insight, not user-decided)
Unequal splits change the data model, so store per-participant shares from day one even though the v1 UI offers equal splits only. This keeps the later change request cheap.

## Key product rules surfaced
- A member with a non-zero balance cannot be removed or leave; they must settle first.
- The receiver confirms a settlement (pending vs confirmed states); the payer alone cannot mark a debt paid.
- Group currency is one base currency, fixed after the first expense.
- Delete is soft delete with a visible activity entry; edits are logged. Nothing changes silently.
- Activity entry is written in the same transaction as each change.
- Balances recompute on every write and are never served stale.
- Settle-up plan uses minimum transactions, with an option to settle only within direct debts.
- Input is validated at the API edge (reject negative or invalid amounts).
- Concurrent edits use an optimistic version check, not silent last-write-wins.
- Store timestamps in UTC and display them in local time.
- Reminders are private only, never public shaming; digests are opt-in.
- No paywall in core splitting; no card or bank details stored.
- Invite link lets people view the group first; sign-up is required only to act.

## Open items for downstream
- Initiative does not exist yet; create it at PRD time (loose session).
- Scale assumption: groups up to ~50 members, thousands of expenses, so paginate lists.
- Future-dated expenses are allowed for planned costs, but flagged.
- Offline use shows a clear error in v1.
- Suggested stack (non-binding): Next.js route handlers, Zod, PostgreSQL with Drizzle, a pure unit-tested balance engine, greedy settle-up matching.
