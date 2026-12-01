---
title: "Members edit or delete an expense without losing history"
type: feature
ticket: 3
created: '2026-12-01'
status: built
baseline_revision: '490c1d7'
route: full
route_source: pinned
risk: high
review: none
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-expense-splitter/ux-system/EXPERIENCE.md'
  - '{project-root}/_bmad-output/initiative-expense-splitter/ux-system/DESIGN.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Members cannot fix a wrong expense. Edits must re-split to the cent, deletes must keep history (INV-4), and two people editing at once must never overwrite each other (AD-8).

**Approach:** `PATCH` and `DELETE` on `/api/groups/[groupId]/expenses/[expenseId]` through the existing `withGroupWrite` path. Every write sends the `version` it read; a mismatch is 409 `VERSION_CONFLICT` carrying the current record. UI: edit page (shared form), delete confirm dialog, conflict view.

## Boundaries & Constraints

**Always:** edits re-split with `splitEqually` over the server-ordered participants (AD-2); version +1 on every edit and delete; activity (`expense.updated`, `expense.deleted`) in the same transaction (INV-3); zero-sum check runs (AD-5); soft delete only, shares kept (INV-4); balance inputs filter deleted rows (AD-7); no new dependency; no `any`.

**Never:** hard delete an expense; edit a deleted expense; overwrite on a version mismatch; balances display (epic-balances); unequal splits.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Edit amount | "Lunch 60.00" x3, PATCH 75.00 with version 1 | shares 2500 each, version 2, `expense.updated` | none |
| Edit participants | PATCH leaving Jo out | shares re-split over remaining, Jo's share row gone | none |
| Soft delete | DELETE with version 1 | `deleted_at` set, version 2, `expense.deleted`, still listed as deleted, not in balances | none |
| Stale edit | Priya saved (v2), Sam PATCH with v1 | nothing changes | 409 `VERSION_CONFLICT` with `current` record |
| Stale delete | DELETE with old version | not deleted | 409 `VERSION_CONFLICT` |
| Deleted edit/delete | PATCH or DELETE on a deleted expense | nothing changes | 409 `EXPENSE_DELETED` |
| Not a member / other group's expense / bad id | any | nothing changes | 404 `NOT_FOUND` |
| Bad body | missing version, bad amount | nothing changes | 400 `VALIDATION_FAILED` |

</frozen-after-approval>

## Code Map

- `src/server/expenses/service.ts` -- `addExpense` and `listExpenses`; add `updateExpense`, `deleteExpense`, `getExpense`; extract shared participant check and expense loader (list and conflict use it); `Expense` gains `version`.
- `src/server/expenses/schema.ts` -- `addExpenseSchema`; add `editExpenseSchema` (+ `version`), `deleteExpenseSchema`.
- `src/server/errors.ts` -- code table; add `EXPENSE_DELETED` 409 and optional `current` on the envelope.
- `src/server/write.ts` -- `withGroupWrite`, `requireMembership` (reuse; export `isUuid`).
- `src/app/api/groups/[groupId]/expenses/[expenseId]/route.ts` -- new PATCH/DELETE; copy pattern of `expenses/route.ts`.
- `src/components/expense-row.tsx` -- deleted rendering and actions; new `expense-actions.tsx` and `ui/confirm-dialog.tsx`.
- `src/app/groups/[groupId]/expenses/new/add-expense-form.tsx` -- moved/generalised to `expenses/expense-form.tsx` for add and edit; new `[expenseId]/edit/page.tsx`.
- `src/domain/balance/balance.ts` -- already ignores deleted; do not change.
- Arch spine AD-11 -- list `EXPENSE_DELETED` (as story 3.1 did for `CURRENCY_LOCKED`).

## Tasks & Acceptance

**Execution:**
- [x] `src/server/errors.ts`, `src/server/write.ts` -- new code, `current` on envelope, `isUuid` -- AD-11/AD-8
- [x] `src/server/expenses/schema.ts` + `conflict.ts` -- edit/delete schemas; client-safe conflict reader -- AD-10
- [x] `src/server/expenses/service.ts` -- update, delete, get -- R3
- [x] `src/app/api/.../[expenseId]/route.ts` -- PATCH, DELETE
- [x] tests: service (edit, participants change, delete, stale, deleted refused, activity, balances, non-member), route (status codes and envelope), conflict reader
- [x] UI: row, actions, confirm dialog, shared form with conflict view, edit page
- [x] `pnpm check`, then one commit

**Acceptance Criteria:**
- Given the four story requirements, each has a test that fails if the behavior breaks.

## Implementation Notes

- Added `EXPENSE_DELETED` (409) and `error.current` to the envelope; AD-11 updated. No migration (`version` and `deleted_at` already existed).
- `AddExpenseForm` became the shared `ExpenseForm` (`expenses/expense-form.tsx`) for add and edit. Confirm dialog uses the native `<dialog>` element (no new dependency).
- Delete also requires `version`. Edit prefill treats members without a share as left out.
- `pnpm check`: 16 test files, 187 tests, lint, typecheck and build green.

## Plan Change Log

## Review Triage Log

## Design Notes

- Edit replaces the expense's share rows (delete then insert) in the same transaction; expenses themselves are never deleted.
- `VERSION_CONFLICT` body: `{ error: { code, message, current: Expense } }`. The deleted check precedes the version check so a stale editor of a deleted expense hears "deleted".
- Delete also requires `version`, so a stale view cannot delete an edited expense silently.

## Verification

**Commands:**
- `pnpm check` -- expected: lint, typecheck, test and build all pass
