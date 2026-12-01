---
id: 2
type: story
title: "Sam leaves people out and sees each share live"
parent: epic-expenses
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

# Sam leaves people out and sees each share live

## Description

Makes logging fast and visible (OKR-3): the participant picker and the live preview that uses the same split function as the server (AD-2).

## Requirements

1. **Leave someone out** (R2)
   **Given** four members
   **When** Sam unticks Jo and saves 60.00
   **Then** three shares of 20.00 are stored, Jo has none, and the row says "Jo left out"

2. **Live preview matches the save** (R2, AD-2)
   **Given** the sheet is open
   **When** Sam types 100 with three participants ticked
   **Then** the preview shows 33.34 / 33.33 / 33.33 and "+0.01 to <first member>" before saving, and the saved rows match exactly

3. **At least one participant** (R2)
   **Given** everyone unticked
   **When** Sam tries to save
   **Then** saving is blocked with "Pick at least one person"

4. **Planned costs** (R2)
   **Given** a date after today
   **When** the expense saves
   **Then** the row shows a "Planned" label

## Boundaries

- Must not change how story 1 stores shares.

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-expenses/epic-expenses.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-expense-splitter/ux-system/mockups/core-loop.html
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-2)
