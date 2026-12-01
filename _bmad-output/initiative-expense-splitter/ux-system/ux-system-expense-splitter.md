---
title: "Expense Splitter: UX system"
template: ux-system
label: "System UX Design"
version: 1.0.0
status: final
created: "2026-12-01"
updated: "2026-12-01"
companions: [DESIGN.md, EXPERIENCE.md]
sources:
  - _bmad-output/initiative-expense-splitter/prd-expense-splitter.md
  - _bmad-output/brief-expense-splitter.md
---

# Expense Splitter: UX system

## Table of Contents

- [Design brief and foundation](#design-brief-and-foundation)
- [Visual identity and tokens](#visual-identity-and-tokens)
- [Information architecture](#information-architecture)
- [Component and state patterns](#component-and-state-patterns)
- [Interaction and accessibility](#interaction-and-accessibility)
- [Key system flows](#key-system-flows)
- [Artifacts and handoffs](#artifacts-and-handoffs)
- [Assumptions](#assumptions)

## Design brief and foundation

The shared UX contract for every epic in the [initiative PRD](../prd-expense-splitter.md). Two contracts hold the rules: [DESIGN.md](DESIGN.md) (how it looks) and [EXPERIENCE.md](EXPERIENCE.md) (how it behaves). This file is the index.

- Form factor: mobile-first responsive web, one column, from 360px.
- Posture: brand-layer delta over shadcn/ui on Tailwind. This is a new brand, not an extension of an existing system.

## Visual identity and tokens

Direction **B · Fresh Fintech** was picked from three options ([directions sketch](.working/directions.html)), with one idea from A: money in monospace with a visible working line. Teal primary, green for owed, red for owe, amber for pending, slate neutrals, light and dark. All text pairs pass 4.5:1. See [DESIGN.md](DESIGN.md).

## Information architecture

Nine surfaces mapped to epics E01–E06; Dashboard and Group are the only top-level places. See [EXPERIENCE.md#information-architecture](EXPERIENCE.md#information-architecture).

## Component and state patterns

Visual anatomy in [DESIGN.md#components](DESIGN.md#components); behaviour (money input, live split preview, blocked actions, version conflict) in [EXPERIENCE.md#component-patterns](EXPERIENCE.md#component-patterns); empty, loading, saving, error, offline, permission, pending and settled states in [EXPERIENCE.md#state-patterns](EXPERIENCE.md#state-patterns).

## Interaction and accessibility

Plain, exact, no-blame voice; WCAG 2.2 AA floor; owed and owe never shown by colour alone. See [EXPERIENCE.md#interaction-and-microcopy](EXPERIENCE.md#interaction-and-microcopy) and [EXPERIENCE.md#accessibility-floor](EXPERIENCE.md#accessibility-floor).

## Key system flows

UJ-1 to UJ-4 from the PRD, told through Sam and Priya with failure paths: [EXPERIENCE.md#key-flows](EXPERIENCE.md#key-flows).

## Artifacts and handoffs

- [.working/directions.html](.working/directions.html): the three directions compared (A Receipt Calm, B Fresh Fintech, C Bold Playful).
- [mockups/core-loop.html](mockups/core-loop.html): Group, Add expense, Why is my balance this?, Settle up, in light and dark.
- No external design tools used.

## Assumptions

- Direction B was chosen by the agent to keep the demo moving; the human may switch to A or C before E02 starts. Affects DESIGN.md.
- shadcn/ui and Tailwind need the human's approval as dependencies in the setup story (AGENTS.md rule). Affects DESIGN.md.
- WCAG 2.2 AA as the accessibility target. Affects EXPERIENCE.md#accessibility-floor.
