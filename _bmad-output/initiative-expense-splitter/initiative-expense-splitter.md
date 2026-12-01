---
type: initiative
title: "Expense Splitter: groups keep a record everyone trusts and settle it"
parent: none
sources:
  - _bmad-output/initiative-expense-splitter/prd-expense-splitter.md
companions:
  - _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
  - _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md
  - _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md
after: []
risk: high
---

# Expense Splitter: groups keep a record everyone trusts and settle it

## Description

A mobile-first web app where a group logs shared costs, sees balances that explain themselves to the cent, and settles up. Built from the [initiative PRD](prd-expense-splitter.md); the core loop (groups, expenses, balances) ships first.

## Outcome

Group accountants stop rebuilding who owes what from chat: every balance adds up and traces to its sources (OKR-1, OKR-2), and logging takes under 10 seconds (OKR-3).

## Requirements

- R1 (E01): A person can sign up, sign in and land on their dashboard; replaces the seeded dev user.
- R2 (E02): An owner creates a group (name, emoji, cover colour, currency), adds members with owner/member roles, shares invite links and archives the group.
- R3 (E03): A member logs an expense split equally, leaving chosen people out, and can edit or soft-delete it; shares add up to the amount to the cent.
- R4 (E04): Each member sees their net balance, who owes whom, and why their balance is what it is.
- R5 (E05): A group gets a fewest-payments settle-up plan, records payments, and the receiver confirms or rejects them.
- R6 (E06): Every change appears in the group activity feed; a personal dashboard totals what you owe and are owed.
- R7 (E07): Members see edit history, filter by category, search, and export a group to CSV.
- R8 (E08): An opted-in member who has owed money for 14+ days gets one private reminder digest.

## Constraints

- C1 (INV-1): money is integer cents; each group's balances sum to zero after every write.
- C2 (INV-2): only members read or change a group's data.
- C3 (INV-3): every change writes an activity entry in the same transaction.
- C4 (INV-4): expenses and settlements are soft-deleted only.
- C5 (INV-5): a member with a non-zero balance cannot leave or be removed.
- C6 (INV-6): a settlement counts only after the receiver confirms it.
- C7 (INV-7): a group's currency is fixed after its first expense.
- C8 (INV-8): every API input is validated at the edge.
- C9 (INV-9): timestamps stored in UTC, shown in local time.

## Done when

- OKR-1 at Good: zero total-mismatch defects and a zero-sum check on every write.
- OKR-2 at Good: every balance line links to its expense or payment.
- OKR-3 at Good: median add-expense time under 10 s.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass on every feature PR.

## Boundaries

- Non-goals: moving money, storing card or bank details, business accounting, public ranking of debtors.
- Unequal splits come later as a change request (PRD Scope).
- Tracer path: create group (E02) → log expense (E03) → see and explain balance (E04) → settle (E05) → all settled in the feed (E06).

## References

- prd — _bmad-output/initiative-expense-splitter/prd-expense-splitter.md, Epic map
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md

## Notes

- Decision (2026-12-01): epics adopted verbatim from the PRD Epic map in its build order: E02 → E03 → E04 → E01 → E05 → E06 → E07 → E08.
- Decision (2026-12-01): Feature 1 = E02 stories 1–3 + E03 stories 1–3; Feature 2 = E04 stories 1–2 (story 3, remove members, is built with Feature 2 only if the human asks). E02's invite story moved to E01, its archive/remove story to E04.
- Decision (2026-12-01): a dedicated setup story opens E02, because AGENTS.md names a setup story and caps stories at one developer-day.
- Parked: OKR-4 (closure) owned by E05/E06, OKR-5 (return use) by E06; instrumentation lands with those epics.
