---
id: 3
type: story
title: "Members edit or delete an expense without losing history"
parent: epic-expenses
covers: [R3]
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

# Members edit or delete an expense without losing history

## Description

Fixes mistakes safely: soft delete (AD-7) and the version check (AD-8), each with an activity entry.

## Requirements

1. **Edit** (R3)
   **Given** "Lunch 60.00" split three ways
   **When** Sam edits it to 75.00
   **Then** the shares become 25.00 each, the version goes up by one and an `expense.updated` entry is written

2. **Soft delete** (R3, INV-4)
   **Given** an expense
   **When** Sam deletes it and confirms the dialog that says "It stays in history"
   **Then** the row stays in the list struck through with "Deleted" and an `expense.deleted` entry is written

3. **Stale edit refused** (R3, AD-8)
   **Given** Sam and Priya opened the same expense at version 1 and Priya saved first
   **When** Sam saves
   **Then** the API answers 409 `VERSION_CONFLICT` and Sam sees both versions to choose from; nothing is overwritten

4. **Deleted cannot be edited** (R3)
   **Given** a deleted expense
   **When** anyone tries to edit it
   **Then** it is refused

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-expenses/epic-expenses.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-7, AD-8)
