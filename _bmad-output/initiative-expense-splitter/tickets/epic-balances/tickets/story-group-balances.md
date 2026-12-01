---
id: 1
type: story
title: "Each member sees their balance and who owes whom"
parent: epic-balances
covers: [R1]
sources: []
companions: []
after: ["3.3"]
refined: true
hitl: false
risk: high
developer: { tier: deep, model: claude-opus-5-5, effort: high }
reviewer: { provider: claude, model: claude-opus-5-5, effort: high }
qa: { provider: claude, model: claude-sonnet-5-5, effort: medium }
---

# Each member sees their balance and who owes whom

## Requirements

1. **Hero balance** (R1)
   **Given** Sam paid 60.00 split between Sam, Priya and Alex
   **When** Sam opens the group
   **Then** the hero reads "You are owed" and "€ 40.00" in the owed colour
   **And** Priya sees "You owe" "€ 20.00" in the owe colour, and a member with nothing reads "All settled"

2. **Balances tab** (R1)
   **Given** the same group
   **When** anyone opens Balances
   **Then** every member is listed with their balance in words ("owes €20.00", "is owed €40.00") and the total is 0.00

3. **Deleted expenses excluded** (R1, INV-4)
   **Given** a deleted expense
   **When** balances are computed
   **Then** it contributes nothing

4. **Zero sum always** (R1, INV-1, OKR-1)
   **Given** generated groups of 1–20 members and 0–200 expenses with random payers, participants and deletions
   **When** the property test computes balances
   **Then** they sum to exactly 0 and each member's balance equals paid minus shares

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-balances/epic-balances.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-expense-splitter/ux-system/mockups/core-loop.html
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-4)

## Notes

- High risk: the reviewer checks the balance of every seeded member by hand.
