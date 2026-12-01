---
type: epic
title: "Expenses"
parent: initiative-expense-splitter
covers: [R3]
sources:
  - _bmad-output/initiative-expense-splitter/prd-expense-splitter.md
companions:
  - _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
  - _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md
  - _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md
after: []
refined: true
risk: high
---

# Expenses

## Description

Fast, exact logging of shared costs. Every expense stores one share row per participant (AD-3) whose sum equals the amount to the cent (INV-1).

## Outcome

Sam logs the team lunch in under 10 seconds and the shares always add up (OKR-1, OKR-3).

## Requirements

- R1 (parent R3): a member logs an expense (amount, description, payer, date) split equally across all members, and sees it in the group list with its working line.
- R2 (parent R3): the member leaves chosen participants out and sees each share update live while typing; future dates are allowed and flagged.
- R3 (parent R3): a member edits or soft-deletes an expense; concurrent edits are caught by a version check.
- R4 (parent R3, OKR-3): the client records time from opening the add form to saved.

## Constraints

- C1 (INV-1): integer cents; shares sum to the amount; remainder cents assigned deterministically (AD-2).
- C2 (INV-3): every create, edit and delete writes an activity entry in the same transaction.
- C3 (INV-4): soft delete only.
- C4 (INV-7): the group's currency locks at its first expense.

## Done when

- A member logs an expense in under 10 s and the shares add up to the amount to the cent (PRD E03).
- Property tests over generated amounts and participant counts prove shares always sum to the total.
- The zero-sum check runs on every expense write.

## Boundaries

- Balances display belongs to epic-balances; only the list and shares here.
- Unequal splits are out (later change request).

## References

- parent — _bmad-output/initiative-expense-splitter/initiative-expense-splitter.md, Requirements
- prd — _bmad-output/initiative-expense-splitter/prd-expense-splitter.md, E03 Expenses
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#component-patterns
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-2, AD-3, AD-5, AD-7, AD-8)
