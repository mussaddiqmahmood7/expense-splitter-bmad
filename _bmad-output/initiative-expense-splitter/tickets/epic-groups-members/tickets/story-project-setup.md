---
id: 1
type: story
title: "The app runs locally against PostgreSQL with a green check"
parent: epic-groups-members
covers: [R1]
sources: []
companions: []
after: []
refined: true
hitl: true
risk: medium
developer: { tier: standard, model: claude-sonnet-5-5, effort: medium }
reviewer: { provider: claude, model: claude-opus-5-5, effort: medium }
qa: { provider: claude, model: claude-sonnet-5-5, effort: medium }
---

# The app runs locally against PostgreSQL with a green check

## Description

Lays the rails every later story builds on: the Next.js app, the database, the seeded dev user and the verification gate. A person approves the dependency list before anything is installed (AGENTS.md).

## Requirements

1. **Dependencies approved first** (R1)
   **Given** the dependency list from the architecture Stack table
   **When** the developer is about to install packages
   **Then** the human has approved each package by name, and nothing outside that list is added

2. **Fresh clone starts** (R1)
   **Given** a clean clone with Docker running
   **When** the developer runs `docker compose up -d`, `pnpm install`, `pnpm db:migrate`, `pnpm db:seed` and `pnpm dev`
   **Then** `http://localhost:3000` shows the app shell with the product name
   **And** the database has users Sam, Priya, Alex and Jo, with Sam as `DEV_USER_ID`

3. **Current user seam** (R1, AD-9)
   **Given** `DEV_USER_ID` is set
   **When** server code asks for the current user
   **Then** it gets Sam
   **And** with `NODE_ENV=production` the dev user is refused with an error

4. **Green gate** (R1)
   **Given** the scaffold
   **When** `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` run
   **Then** all pass, and a file using `any` makes `pnpm lint` fail

5. **Commands recorded** (R1)
   **Given** the scripts exist
   **When** the story is done
   **Then** AGENTS.md "Running and verifying" lists the exact commands and its two TODO lines are resolved

## Boundaries

- Must not add product features; only the shell page.
- Tailwind theme tokens follow DESIGN.md colours so later stories do not restyle.

## References

- parent — _bmad-output/initiative-expense-splitter/tickets/epic-groups-members/epic-groups-members.md, Requirements
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md, Stack
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md, Structural seed and operations
- architecture — _bmad-output/initiative-expense-splitter/arch-spine/arch-spine-expense-splitter.md (AD-9)
- design — _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md

## Notes

- High-touch step: the human approves the dependency list (hitl).
