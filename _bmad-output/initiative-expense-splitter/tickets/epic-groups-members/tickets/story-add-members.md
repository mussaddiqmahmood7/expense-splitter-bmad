---
id: 3
type: story
title: "Sam adds members and sees them listed with roles"
parent: epic-groups-members
covers: [R3]
sources: []
companions: []
after: [2]
refined: true
hitl: false
risk: medium
developer: { tier: standard, model: claude-sonnet-5-5, effort: medium }
reviewer: { provider: claude, model: claude-opus-5-5, effort: medium }
qa: { provider: claude, model: claude-sonnet-5-5, effort: medium }
---

# Sam adds members and sees them listed with roles

## Description

Gives the group its people and puts group isolation (INV-2) under test, so every later route inherits it.

## Requirements

1. **Add a member** (R3)
   **Given** Sam owns "Team lunch"
   **When** Sam adds priya@example.com on the Members page
   **Then** Priya appears in the list as member and Sam as owner
   **And** an activity entry `member.added` is written in the same transaction

2. **Only owners add** (R3)
   **Given** Priya is a member, not an owner
   **When** Priya tries to add someone
   **Then** the action is not offered in the UI and the API answers 403

3. **No duplicates, no strangers** (R3, INV-8)
   **Given** Priya is already a member
   **When** Sam adds Priya again, or an email with no account
   **Then** nothing changes and a plain message says why

4. **Group isolation** (R3, INV-2, AD-6)
   **Given** Jo is not a member of "Team lunch"
   **When** Jo opens the group page, the members page, or any `/api/groups/<id>/…` route
   **Then** the page says "You don't have access to this group" and the API answers 404

## Boundaries

- Must not offer remove or leave yet (story 5 after balances).

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-groups-members/epic-groups-members.md, Requirements
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#information-architecture
- design — _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md#state-patterns
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-5, AD-6)

## Notes

- To test isolation locally, the seed can switch `DEV_USER_ID` to Jo.
