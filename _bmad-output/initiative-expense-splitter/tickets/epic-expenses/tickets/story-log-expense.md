---
id: 1
type: story
title: "Sam logs an expense split equally across the group"
parent: epic-expenses
covers: [R1, R4]
sources: []
companions: []
after: ["2.3"]
refined: true
hitl: false
risk: high
developer: { tier: deep, model: claude-opus-5-5, effort: high }
reviewer: { provider: claude, model: claude-opus-5-5, effort: high }
qa: { provider: claude, model: claude-sonnet-5-5, effort: medium }
---

# Sam logs an expense split equally across the group

## Description

The heart of OKR-1: money parsing, the one split function (AD-2), share rows (AD-3) and the zero-sum check (AD-5). Everything later trusts this code.

## Requirements

1. **Log and list** (R1)
   **Given** "Team lunch" with Sam, Priya and Alex
   **When** Sam adds 60.00, "Lunch", paid by Sam, today
   **Then** the list shows "Lunch · Sam paid € 60.00" with "60.00 ÷ 3 = 20.00 each"
   **And** three share rows of 2000 cents exist and an activity entry `expense.created` was written in the same transaction

2. **Remainder cents are exact and fixed** (R1, INV-1, AD-2)
   **Given** three members ordered by when they joined
   **When** 100.00 is split
   **Then** shares are 33.34, 33.33, 33.33 with the extra cent on the earliest member, every time

3. **Shares always sum** (R1, OKR-1)
   **Given** generated amounts from 0.01 to 9,999,999.99 and 1 to 50 participants
   **When** the property test runs
   **Then** every split sums to the amount, no share differs from another by more than one cent, and no float is involved

4. **Bad amounts refused** (R1, INV-8)
   **Given** the add form or the API
   **When** the amount is 0, negative, "60.001", "abc" or above 9,999,999.99
   **Then** nothing is saved; the API answers 400 `VALIDATION_FAILED` and the form says "Enter an amount above 0.00"

5. **Currency locks** (R1, INV-7)
   **Given** a group with its first expense
   **When** anyone tries to change the group currency through the API
   **Then** it is refused

6. **Zero-sum guard** (R1, AD-5)
   **Given** a write that would leave the group's balances not summing to zero
   **When** it commits
   **Then** the transaction rolls back with `ZERO_SUM_VIOLATION` (proved by a test that forces a bad share row)

7. **Logging time recorded** (R4, OKR-3)
   **Given** Sam opens the add-expense sheet
   **When** the expense saves
   **Then** a client timing event with the milliseconds from open to saved is emitted (console logger until analytics exists)

## Boundaries

- Must not show balances yet (epic-balances).
- Non-members cannot add or list expenses (INV-2).

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-expenses/epic-expenses.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#key-flows
- design — _bmad-output/initiative-expense-splitter/ux-system/mockups/core-loop.html
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-2, AD-3, AD-5, AD-10, AD-11)

## Notes

- High risk: beyond the criteria, the reviewer re-derives three splits by hand and compares them with the stored rows.
