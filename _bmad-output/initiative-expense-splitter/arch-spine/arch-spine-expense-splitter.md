---
title: "Expense Splitter: architecture spine"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
status: final
created: "2026-12-01"
updated: "2026-12-01"
sources:
  - _bmad-output/initiative-expense-splitter/prd-expense-splitter.md
  - _bmad-output/initiative-expense-splitter/ux-system/DESIGN.md
  - _bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md
  - AGENTS.md
---

# Expense Splitter: architecture spine

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants)
- [Coupling radar](#coupling-radar)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [Invariants and decisions](#invariants-and-decisions)
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Capability map](#capability-map)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)

## Context and inherited invariants

Greenfield. Builds on the [initiative PRD](../prd-expense-splitter.md) and the [UX system](../ux-system/ux-system-expense-splitter.md). No parent enterprise architecture. Stack fixed by [AGENTS.md](../../../AGENTS.md): one Next.js repo (App Router, route handlers for the API), TypeScript, PostgreSQL via Drizzle, Zod at the edge.

Targets every decision below was checked against:

- **OKR-1 Exact balances**: 0 total-mismatch defects; Good adds a zero-sum check on every write.
- **OKR-2 Explained balances**: 100% of balances traceable to their sources.
- **OKR-3 Fast logging**: Passable < 20 s, Good < 10 s from opening the form to saved.
- **INV-1** cents, zero-sum · **INV-2** group isolation · **INV-3** activity in the same transaction · **INV-4** soft delete · **INV-5** settle before leaving · **INV-6** receiver confirms · **INV-7** fixed currency · **INV-8** validated edge · **INV-9** UTC.

## Coupling radar

Cross-cutting signals pulled from the PRD's "Saved for this epic" notes. Each is fixed once here so separately built epics agree.

| Signal | Source | Settled by |
|---|---|---|
| Every write is guarded, audited and zero-sum checked | INV-2, INV-3, OKR-1 Good | AD-5 |
| Shares must be traceable and later unequal | E03, E04, OQ-2 | AD-3 |
| Live share preview on the client equals the server's split | E03 "live preview" | AD-2 |
| Concurrent edits never last-write-wins | E03 | AD-8 |
| Who is the current user before accounts exist | OQ-5, E01 | AD-9 |
| Pending vs confirmed settlements feed balances | E05, INV-6 | AD-4 |

## Design paradigm and boundaries

A **modular monolith** in one Next.js app. Pure domain code knows nothing about HTTP or the database; services own transactions; route handlers only validate and translate.

```mermaid
flowchart TD
  UI["app/ pages + components (Server and Client Components)"] -->|fetch /api| API["app/api/** route handlers: Zod parse, call service, map errors"]
  UI -->|server-side reads| SVC
  API --> SVC["src/server/<module>/service.ts: membership guard, transaction, activity"]
  SVC --> DOM["src/domain/*: pure money, split, balance math (no I/O)"]
  SVC --> DB["src/server/db: Drizzle schema + client"]
  UI -.->|same pure split for live preview| DOM
```

Rules: arrows point one way only. `src/domain` imports nothing from `src/server` or `app`. Route handlers never touch Drizzle directly.

## Invariants and decisions

### AD-1 — Modular monolith with pure domain core
- **Binds:** all
- **Prevents:** money maths scattered through route handlers and components, where it cannot be tested alone.
- **Rule:** money, split and balance logic lives in `src/domain/` as pure functions with unit tests; services in `src/server/<module>/` call them.
- **Why:** OKR-1 depends on testing the maths without a database.

### AD-2 — Money is an integer number of cents; one split function
- **Binds:** E03, E04, E05
- **Prevents:** float rounding and a client preview that disagrees with the saved split (INV-1).
- **Rule:** amounts cross the API as decimal strings (`"60.00"`), are parsed by `parseAmount()` into a branded `Cents` integer, and stored in integer columns. `splitEqually(total, participantIds)` floors `total / n` and gives the remainder cents, one each, to participants in ascending membership `createdAt` order (then id). The add-expense form imports the same function for the live preview.

### AD-3 — Store one share row per participant (settles OQ-2)
- **Binds:** E03, E04, E07
- **Prevents:** recomputing historical shares from current membership, and an expensive migration when unequal splits arrive.
- **Rule:** saving an expense writes `expense_shares(expense_id, membership_id, amount_cents)` rows in the same transaction; their sum must equal the expense amount (checked in the service and by a DB check in tests). Unequal splits later only change how the rows are computed.
- **Why:** makes "why is my balance this?" (OKR-2) a plain read of rows, and keeps OQ-2's future change cheap.

### AD-4 — Balances are derived, never stored
- **Binds:** E04, E05, E06
- **Prevents:** a stored balance drifting from its sources.
- **Rule:** balance = Σ amounts paid by the member on active expenses − Σ the member's shares on active expenses + Σ confirmed settlements paid − Σ confirmed settlements received. Soft-deleted rows (INV-4) and pending or rejected settlements (INV-6) are excluded. Computed in `src/domain/balance` from rows a service loads for one group.

### AD-5 — One guarded write path: `withGroupWrite`
- **Binds:** all writes to group data
- **Prevents:** a write that skips the membership check (INV-2), skips the activity entry (INV-3), or leaves the group off zero (OKR-1 Good).
- **Rule:** every group mutation runs inside `withGroupWrite({ groupId, actorId, activity }, fn)`, which in one transaction: checks the actor is an active member (else `NOT_FOUND`, per AD-6), runs `fn`, inserts the activity entry, recomputes the group's balances and throws `ZERO_SUM_VIOLATION` (rolling back) if they do not sum to 0.

### AD-6 — Group reads go through a membership guard
- **Binds:** all reads of group data
- **Prevents:** leaking another group's data (INV-2).
- **Rule:** service read functions take `actorId` and call `requireMembership(groupId, actorId)` first. Non-members get `404 NOT_FOUND`, not 403, so group ids cannot be probed.

### AD-7 — Soft delete with `deleted_at`
- **Binds:** E03, E05
- **Rule:** expenses and settlements have a nullable `deleted_at timestamptz`; nothing is hard-deleted (INV-4). Lists show deleted rows marked as deleted; balance inputs filter them out.

### AD-8 — Optimistic version check on edits
- **Binds:** E03 (and any later editable record)
- **Rule:** editable rows carry `version integer`. An update must send the version it read; a mismatch returns `409 VERSION_CONFLICT` with the current record.

### AD-9 — Current-user seam with a seeded dev user (settles OQ-5)
- **Binds:** all; E01 replaces it
- **Prevents:** auth checks sprinkled around code that E01 must later hunt down.
- **Rule:** the only way to know the actor is `getCurrentUser()` in `src/server/auth/current-user.ts`. Until E01 it returns the user whose id is in `DEV_USER_ID` and refuses to run when `NODE_ENV=production`. `pnpm db:seed` creates that user and four teammates (Sam, Priya, Alex, Jo). E01 swaps the function body for a real session; callers do not change.

### AD-10 — Zod at the edge, shared with forms
- **Binds:** all route handlers
- **Rule:** each module has `schema.ts` with Zod schemas used by the route handler and by the client form. Unknown keys are stripped; amounts must match `^\d{1,7}(\.\d{1,2})?$` and be above 0 (INV-8). Group currency is immutable once an expense exists (INV-7), enforced in the service.

### AD-11 — Error envelope
- **Binds:** all route handlers
- **Rule:** errors return `{ "error": { "code": "UPPER_SNAKE", "message": "plain sentence", "fields"?: { "<field>": "message" } } }`. Codes map to status: `VALIDATION_FAILED` 400, `FORBIDDEN` 403 (a member lacks the role), `NOT_FOUND` 404, `ALREADY_MEMBER` 409, `CURRENCY_LOCKED` 409 (group already has an expense, INV-7), `VERSION_CONFLICT` 409 (carries the current record as `error.current`, AD-8), `EXPENSE_DELETED` 409 (the expense was soft-deleted and cannot be changed), `BALANCE_NOT_ZERO` 409, `ZERO_SUM_VIOLATION` 500, `INTERNAL` 500 (unexpected; no details leaked).

## Consistency conventions

| Concern | Convention |
|---|---|
| IDs | UUID, generated by Postgres (`gen_random_uuid()`) |
| Tables / columns | `snake_case`, plural tables (`groups`, `memberships`, `expenses`, `expense_shares`, `settlements`, `activity_entries`) |
| TS names | `camelCase` values, `PascalCase` types; files `kebab-case.ts` |
| Money | `amount_cents integer` in DB, `Cents` branded number in TS, decimal string on the wire |
| Time | `timestamptz`, written as UTC; expense `date` is a `date` column; formatted only in the UI (INV-9) |
| API routes | `app/api/groups/[groupId]/expenses/route.ts` style; JSON in and out |
| Activity | `activity_entries(type, group_id, actor_id, subject_id, payload jsonb, created_at)`; types like `expense.created` |
| Types | no `any`; `unknown` plus narrowing (ESLint `no-explicit-any` as error) |
| Tests | `*.test.ts` beside the file; DB tests use the Compose test database |
| Commits | conventional commits; one branch `feat/<epic-slug>` and one PR per feature |

## Stack

Versions checked on the npm registry on 2026-12-01.

| Name | Version | Why |
|---|---|---|
| Node.js | 24 LTS (24.22 local) | runtime |
| pnpm | 12.18 | package manager |
| Next.js | 16.4.6 | App Router + route handlers (AGENTS.md) |
| React / React DOM | 19.3.1 | Next.js peer |
| TypeScript | 7.0.2 | language |
| drizzle-orm / drizzle-kit | 0.45.4 / 0.31.11 | DB access and migrations (AGENTS.md) |
| postgres (driver) | 4.2.0 | Postgres client for Drizzle |
| PostgreSQL | 18 (Docker `postgres:18-alpine`) | database; 19 is out but 18 is the boring choice |
| zod | 4.6.7 | edge validation (AGENTS.md) |
| tailwindcss | 4.3.5 | styling (UX system) |
| shadcn (CLI) | 4.23.1 | copies UI components into the repo (UX system) |
| vitest | 5.1.2 | unit and DB tests |
| fast-check | 4.11.0 | property tests for split and balances (OKR-1 Excellent) |
| eslint / eslint-config-next | 10.16.0 / 16.4.6 | lint, `no-explicit-any` as error |

Every package above except the AGENTS.md stack is a new dependency and needs the human's approval in the setup story.

## Structural seed and operations

- **Environments:** local only for the first release slice. `docker compose up -d` starts Postgres (`app` and `app_test` databases). Deployment target is deferred.
- **Verification gate (CI and local):** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` must pass before a PR is opened.
- **Backups, scaling, cost:** not applicable until deployment is chosen; no metered dependencies in the core loop.

```text
app/                      pages, layouts, app/api/** route handlers
src/domain/money/         parseAmount, formatCents, splitEqually
src/domain/balance/       computeBalances, explainBalance
src/server/db/            schema.ts, client.ts, seed.ts
src/server/auth/          current-user.ts (AD-9)
src/server/write.ts       withGroupWrite (AD-5)
src/server/groups/        schema.ts, service.ts
src/server/expenses/      schema.ts, service.ts
src/components/ui/        shadcn components
drizzle/                  generated migrations
docker-compose.yml
```

```mermaid
erDiagram
  USERS ||--o{ MEMBERSHIPS : has
  GROUPS ||--o{ MEMBERSHIPS : has
  GROUPS ||--o{ EXPENSES : contains
  MEMBERSHIPS ||--o{ EXPENSES : "paid by"
  EXPENSES ||--|{ EXPENSE_SHARES : "split into"
  MEMBERSHIPS ||--o{ EXPENSE_SHARES : owes
  GROUPS ||--o{ SETTLEMENTS : contains
  GROUPS ||--o{ ACTIVITY_ENTRIES : logs
```

## Capability map

| Epic | Location | Governing decisions |
|---|---|---|
| Setup | repo root, `docker-compose.yml`, `src/server/db`, `src/server/auth` | AD-9, Stack, conventions |
| E02 Groups & members | `src/server/groups`, `app/groups/**`, `app/api/groups/**` | AD-5, AD-6, AD-9, AD-10 |
| E03 Expenses | `src/domain/money`, `src/server/expenses`, add-expense sheet | AD-2, AD-3, AD-5, AD-7, AD-8, AD-10 |
| E04 Balances | `src/domain/balance`, Balances tab, "why" sheet | AD-1, AD-4, AD-6 |
| E05 Settle up | `src/server/settlements` | AD-4, AD-5, AD-7 |
| E01, E06–E08 | later | AD-9 replaced by E01 |

## Explicitly deferred decisions

| Decision | Owner | Revisit when |
|---|---|---|
| Sign-in method and email provider (OQ-1) | E01 | before E01 starts |
| Settle-up default: whole group vs direct debts (OQ-3) | E05 | before E05 |
| Reminder timing and email provider (OQ-4) | E08 | before E08 |
| Hosting and deployment target | Winston | before the first public release |
| Concrete table columns beyond the ERD names | each epic's stories | when the story is built |

## Open questions

None blocking Feature 1.
