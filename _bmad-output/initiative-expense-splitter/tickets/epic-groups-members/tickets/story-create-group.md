---
id: 2
type: story
title: "Sam creates a group and opens it"
parent: epic-groups-members
covers: [R2]
sources: []
companions: []
after: [1]
refined: true
hitl: false
risk: low
developer: { tier: standard, model: claude-sonnet-5-5, effort: medium }
reviewer: { provider: claude, model: claude-opus-5-5, effort: medium }
qa: { provider: claude, model: claude-sonnet-5-5, effort: medium }
---

# Sam creates a group and opens it

## Description

The first thing a user does. Brings in `withGroupWrite` (AD-5), the error envelope (AD-11) and the Group page shell that expenses and balances fill later.

## Requirements

1. **Create a group** (R2)
   **Given** Sam is the current user
   **When** Sam submits name "Team lunch", emoji 🍜, a cover colour and currency EUR on /groups/new
   **Then** Sam lands on the new group's page showing 🍜 Team lunch and EUR
   **And** Sam is its owner, and an activity entry `group.created` exists from the same transaction

2. **Home lists my groups** (R2)
   **Given** Sam belongs to two groups and Priya's own group does not include Sam
   **When** Sam opens /
   **Then** both of Sam's groups are listed with emoji and name, and Priya's group is not

3. **Empty group** (R2)
   **Given** a group with no expenses
   **When** Sam opens it
   **Then** it shows "No expenses yet" and an **Add expense** action (disabled until epic-expenses)

4. **Invalid input refused** (R2, INV-8)
   **Given** the create form or `POST /api/groups`
   **When** the name is empty or over 60 characters, or the currency is not a 3-letter ISO code
   **Then** nothing is saved and the API answers 400 `VALIDATION_FAILED` with field messages shown under the fields

## Boundaries

- Must not allow currency change UI (INV-7 is enforced once expenses exist).

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-groups-members/epic-groups-members.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#information-architecture
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-expense-splitter/ux-system/mockups/core-loop.html
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-5, AD-10, AD-11)
