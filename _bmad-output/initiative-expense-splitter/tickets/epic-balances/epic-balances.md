---
type: epic
title: "Balances"
parent: initiative-expense-splitter
covers: [R4]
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

# Balances

## Description

Turns expenses into numbers people trust. Balances are derived on read (AD-4) and every one traces to its sources.

## Outcome

Priya sees "You owe €23.40" and, one tap later, exactly why (OKR-1, OKR-2).

## Requirements

- R1 (parent R4): each member sees their net balance in the group hero and a Balances tab with who owes whom; the group sums to zero.
- R2 (parent R4, OKR-2): "Why is my balance this?" lists every expense share and confirmed payment behind a balance, each with its working, adding up to the cent.
- R3 (PRD E02, INV-5): an owner archives a group and removes members; anyone with a non-zero balance cannot be removed or leave.

## Constraints

- C1 (INV-1): balances sum to exactly zero.
- C2 (INV-4, INV-6): deleted expenses and unconfirmed settlements do not count.
- C3 (INV-5): settle before leaving.

## Done when

- Every balance in a seeded group traces to its sources and the group sums to zero (PRD E04).
- Property tests over generated groups prove the zero sum.

## Boundaries

- Settle-up plans belong to epic-settle-up; settlements are read once that epic exists.

## References

- parent — _bmad-output/initiative-expense-splitter/initiative-expense-splitter.md, Requirements
- prd — _bmad-output/initiative-expense-splitter/prd-expense-splitter.md, E04 Balances
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#key-flows
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-1, AD-4, AD-6)
