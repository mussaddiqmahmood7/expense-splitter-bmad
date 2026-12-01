---
id: 2
type: story
title: "Priya sees why her balance is what it is"
parent: epic-balances
covers: [R2]
sources: []
companions: []
after: [1]
refined: true
hitl: false
risk: medium
developer: { tier: standard, model: claude-sonnet-5-5, effort: medium }
reviewer: { provider: claude, model: claude-opus-5-5, effort: medium }
qa: { provider: claude, model: claude-sonnet-5-5, effort: medium }
---

# Priya sees why her balance is what it is

## Requirements

1. **Explain** (R2, OKR-2)
   **Given** Priya's balance comes from three lunches
   **When** she taps her balance
   **Then** a sheet lists each lunch with its date, payer, her share and its working ("60.00 ÷ 4 = 15.00"), and a total equal to her balance to the cent

2. **Each line links** (R2, OKR-2 Good)
   **Given** the sheet
   **When** Priya taps a line
   **Then** she reaches that expense

3. **Deleted shown, not counted** (R2, INV-4)
   **Given** one of the lunches was deleted
   **When** the sheet opens
   **Then** it appears struck through as "Deleted · not counted" and the total excludes it

4. **Every balance traces** (R2, OKR-2)
   **Given** the seeded group
   **When** an automated test explains every member's balance
   **Then** each explanation's total equals the computed balance

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-balances/epic-balances.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#key-flows
- design — _bmad-output/initiative-expense-splitter/ux-system/mockups/core-loop.html
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-4)
