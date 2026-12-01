---
type: epic
title: "Groups & members"
parent: initiative-expense-splitter
covers: [R2]
sources:
  - _bmad-output/initiative-expense-splitter/prd-expense-splitter.md
companions:
  - _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
  - _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md
  - _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md
after: []
refined: true
risk: medium
---

# Groups & members

## Description

The container every other epic stores its records in. An owner creates a group with a name, emoji, cover colour and currency, adds members, and sees roles. The core stories need nothing from other epics.

## Outcome

Sam can set up "Team lunch" with the team in under a minute, and no group looks like "Group 1".

## Requirements

- R1 (parent R2): the app runs locally against PostgreSQL with a seeded dev user and a green verification gate.
- R2 (parent R2): an owner creates a group with name, emoji, cover colour and currency, and opens it.
- R3 (parent R2): an owner adds existing people as members; the group lists members with owner/member roles.

## Constraints

- C1 (INV-2): only members read or change the group.
- C2 (INV-3): group and membership changes write activity entries in the same transaction (AD-5).
- C4 (INV-7): currency fixed after the first expense.

## Done when

- An owner creates a group, adds three members and sees them listed (PRD E02 done-when).
- A non-member gets "You don't have access to this group" for every group URL and API route.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.

## Boundaries

- Expenses belong to epic-expenses; balances to epic-balances.
- No real sign-in here; the seeded dev user stands in (AD-9).

## References

- parent — _bmad-output/initiative-expense-splitter/initiative-expense-splitter.md, Requirements
- prd — _bmad-output/initiative-expense-splitter/prd-expense-splitter.md, E02 Groups & members
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#information-architecture
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-5, AD-6, AD-9, AD-10)

## Notes

- Decision (2026-12-01): stories 1–3 form Feature 1 with epic-expenses.
- Decision (2026-12-01): invite links moved to epic-accounts (story 1.1) and archive/remove-member to epic-balances (story 4.3), because each needs that epic; this removed an order conflict in the tree check.
- Decision (2026-12-01): before E01, members are added by picking from existing (seeded) people by email; invites replace this in story 4.
