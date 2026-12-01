---
title: "Expense Splitter: initiative PRD"
template: prd
label: "Initiative PRD"
version: 1.4.0
status: final
created: "2026-12-01"
updated: "2026-12-01"
sources:
  - _bmad-output/brief-expense-splitter.md
  - _bmad-output/brainstorm-group-expense-splitter/brainstorm-group-expense-splitter.md
---

# Expense Splitter: initiative PRD

## Table of Contents

- [Problem and users](#problem-and-users)
- [OKRs](#okrs)
- [Scope and non-goals](#scope-and-non-goals)
- [Invariants](#invariants)
- [Shared nouns and seams](#shared-nouns-and-seams)
- [Journeys](#journeys)
- [Epic map](#epic-map)
- [Deferred decisions and risks](#deferred-decisions-and-risks)

## Problem and users

Written for the product owner, the architect and the coding agents who build the epics. It builds on the product brief (`_bmad-output/brief-expense-splitter.md`) and the brainstorm intent (`_bmad-output/brainstorm-group-expense-splitter/`).

In groups that share costs, one person becomes the **group accountant**: they pay first, rebuild who owes what from chat and memory, and chase people for small amounts. Groups fall back to chat, spreadsheets or "call it even" because they don't trust the numbers they see. Expense Splitter is a new, mobile-first web app where every balance explains itself and always adds up to the cent.

- **Primary users:** group accountants (trip bookers, team-lunch organisers, flatmates who pay the rent). Job: keep a record everyone trusts without being the one who maintains it.
- **Secondary users:** the other group members. Job: know what they owe and settle it without awkwardness.
- **Non-users:** businesses that need approvals, invoicing or accounting exports, and anyone looking to move money. The app records payments; it never makes them.

## OKRs

**Objective 1: people trust the numbers.**

| ID | Measure | Today | Passable | Good | Excellent | How measured / when read | Epics |
|---|---|---|---|---|---|---|---|
| **OKR-1 Exact balances** | Confirmed "totals don't add up" defects | n/a (new) | 0 in release | 0, plus an automated zero-sum check on every write | 0, plus a property-test suite over generated groups in CI | Defect tracker + CI; every release | E03, E04, E05 |
| **OKR-2 Explained balances** | Share of balance views where "why is my balance this?" resolves to its source expenses and payments | n/a | 100% of balances traceable | 100%, with each line linking to its expense | 100%, plus a one-sentence plain-language explanation | Automated test over seeded groups; every release | E04 |

**Objective 2: logging and settling is effortless.**

| ID | Measure | Today | Passable | Good | Excellent | How measured / when read | Epics |
|---|---|---|---|---|---|---|---|
| **OKR-3 Fast logging** | Median time from opening the add form to saved expense | n/a | < 20 s | < 10 s | < 5 s | Client timing event; weekly | E03 |
| **OKR-4 Closure** | Groups with expenses that reach "all settled" within 30 days | n/a | 30% | 50% | 70% | Product analytics; monthly | E05, E06, E08 |
| **OKR-5 Return use** | New groups logging a 2nd expense within 7 days | n/a | 20% | 40% | 60% | Product analytics; weekly | E01, E02, E03, E06 |

Bands for OKR-3 to OKR-5 are the PM's proposals, built from the success criteria in the approved brief; they get re-set after the first month of real use.

**Counter-metrics**
- Expense edit/delete rate within 1 hour of creation keeps **OKR-3** honest: fast but wrong logging is not a win.
- Settlements left unconfirmed for over 7 days keeps **OKR-4** honest: confirmation friction must not hide behind "settled".

## Scope and non-goals

**In now (first release):**
- Groups with members, equal-split expenses (leaving people out of one expense allowed), explained balances. This is the core loop, built first.
- Then accounts with invite links, settle up, the activity feed and the personal dashboard.
- Should-haves: edit history, categories and filters, search, CSV export, reminder digest.

**Later, and what would bring it in:**
- **Unequal splits** (percentages, exact amounts, shares): the first change after the core loop ships, through a PRD update and re-sliced stories.
- Receipts, recurring expenses, multiple currencies, group stats: once OKR-5 reaches Good.

**Never:**
- Moving money, or storing card or bank details.
- Business accounting: approvals, invoices, tax.
- Public ranking or shaming of members who owe.

**Scope call (PM proposal, agreed by the product owner):** eight epics is ambitious for one release. The first slice is the **core loop**: groups and members (core), then expenses, then balances. It proves OKR-1 and OKR-2 before anything else. Until accounts land, a seeded development user stands in for sign-in.

## Invariants

- **INV-1 Money is exact:** amounts are stored as integer minor units (cents) and never as floats; each group's balances sum to exactly zero after every write. Remainder cents from an equal split are assigned deterministically.
- **INV-2 Group isolation:** only members of a group can read or change that group's data.
- **INV-3 Nothing changes silently:** every create, edit, delete and settlement writes an activity entry in the same transaction as the change.
- **INV-4 Soft delete:** expenses and settlements are never hard-deleted; a deleted one stays visible in history and drops out of balances.
- **INV-5 Settle before leaving:** a member with a non-zero balance cannot be removed and cannot leave the group.
- **INV-6 Receiver confirms:** a settlement affects balances only after its receiver confirms it.
- **INV-7 Fixed currency:** a group has one currency, and it cannot change after the group's first expense.
- **INV-8 Validated edge:** every API input is validated at the edge; invalid or negative amounts are rejected before they reach storage.
- **INV-9 Time in UTC:** timestamps are stored in UTC and shown in the viewer's local time.

## Shared nouns and seams

| Noun | What it is | Major states | Record held by |
|---|---|---|---|
| **User** | A person with an account (a seeded dev user until E01) | active | App database |
| **Group** | A set of members sharing costs, with name, emoji and currency | active → archived | App database |
| **Membership** | A user's place in a group, with role owner or member | invited → active → left | App database |
| **Expense** | A cost one member paid for some participants | active → deleted (soft) | App database |
| **Participant share** | One participant's portion of an expense, in cents | (follows its expense) | App database (shape decided in OQ-2) |
| **Settlement** | A recorded payment from one member to another | pending → confirmed / rejected; deleted (soft) | App database |
| **Balance** | A member's net position in a group, derived from expenses and confirmed settlements | (derived, never stored as truth) | Computed |
| **Activity entry** | An immutable record of a change to group data | (append-only) | App database |
| **Invite** | A link that lets someone join a group | open → used / revoked | App database |

```mermaid
erDiagram
  USER ||--o{ MEMBERSHIP : has
  GROUP ||--o{ MEMBERSHIP : has
  GROUP ||--o{ EXPENSE : contains
  EXPENSE ||--|{ PARTICIPANT_SHARE : "splits into"
  MEMBERSHIP ||--o{ PARTICIPANT_SHARE : owes
  GROUP ||--o{ SETTLEMENT : contains
  GROUP ||--o{ ACTIVITY_ENTRY : logs
  GROUP ||--o{ INVITE : issues
```

```mermaid
stateDiagram-v2
  [*] --> pending: payer records payment
  pending --> confirmed: receiver confirms (E05)
  pending --> rejected: receiver rejects (E05)
  confirmed --> deleted: soft delete (E05)
  pending --> deleted: payer withdraws (E05)
```

**Seams:** none in the first release. The app is one Next.js web app with its own PostgreSQL database. An email provider for invites and reminders comes with E01 and E08 (provider choice is decided in OQ-1 and OQ-4).

## Journeys

- **UJ-1 Log a shared cost:** Sam organises the team lunch. Sam creates a "Team lunch" group (E02), adds the team (E02), and logs today's lunch, paid by Sam and split equally, leaving out one colleague who was away (E03). Everyone's balance updates at once (E04).
- **UJ-2 Understand a balance:** Priya sees she owes 23.40. She opens "why is my balance this?" and sees the three lunches and one payment behind the number, each adding up to the cent (E04).
- **UJ-3 Settle up:** at month end Sam opens settle up and sees the fewest payments that clear the group (E05). Priya records her payment to Sam; Sam confirms it (E05). The group shows "all settled", and the activity feed shows each step (E06).
- **UJ-4 Join a group:** a new teammate opens Sam's invite link, sees the group, signs up and joins (E01, E02). Their dashboard shows them owing nothing yet (E06).

```mermaid
flowchart LR
  A[Create group E02] --> B[Add members E02]
  B --> C[Log expense E03]
  C --> D[Balances update E04]
  D --> E[Why is my balance this? E04]
  D --> F[Settle-up plan E05]
  F --> G[Record payment E05]
  G --> H{Receiver confirms?}
  H -- yes --> I[All settled E06]
  H -- no --> F
```

## Epic map

**Build order:** E02 core → E03 → E04 (the core loop), then E01 → E05 → E06 → E07 → E08. The first epic to take up is **E02 Groups & members (core)**, because every other epic stores its records inside a group. Delivery milestones: **Feature 1** = the E02 core stories + E03; **Feature 2** = E04. Work stops after each feature for review.

### E01 Accounts
Delivers sign-up, sign-in, sessions and a basic profile for every user. Done when a new person can create an account, sign in and land on their dashboard. Moves OKR-5. Replaces the seeded dev user used by the core loop.
Saved for this epic:
- Invite link lets a person view the group first; sign-up is needed only to act.

### E02 Groups & members
Delivers creating a group (name, emoji, cover colour, currency), adding members, owner/member roles, invite links (after E01) and archiving. Done when an owner can create a group, add three members and see them listed. Moves OKR-5. The core stories (create, add members, roles) need nothing from other epics; invites need E01.
Saved for this epic:
- Every group gets an emoji, name and cover colour, so they're not all "Group 1".
- A member with a non-zero balance can't be removed (INV-5).

### E03 Expenses
Delivers fast logging of an expense (amount, description, payer, date) split equally across the group, leaving chosen participants out, plus edit and soft delete. Done when a member logs an expense in under 10 seconds and the shares add up to the amount to the cent. Moves OKR-1, OKR-3, OKR-5. Needs groups and memberships from E02.
Saved for this epic:
- Live preview of each person's share while typing.
- Future-dated expenses are allowed for planned costs, and flagged.
- Concurrent edits use an optimistic version check, never silent last-write-wins.

### E04 Balances
Delivers each member's net balance per group, who owes whom, and "why is my balance this?" tracing every number to its expenses and confirmed payments. Done when every balance in a seeded group traces to its sources and the group sums to zero. Moves OKR-1, OKR-2. Needs expenses from E03; reads settlements from E05 once that exists.
Saved for this epic:
- Show the formula: "120.00 ÷ 3 = 40.00 each".
- Big readable numbers: green for owed, red for owe.

### E05 Settle up
Delivers a settle-up plan with the fewest payments, recording a payment, and receiver confirm or reject. Done when a group with five members settles with at most four payments and reaches "all settled". Moves OKR-1, OKR-4. Needs balances from E04 and accounts from E01.
Saved for this epic:
- Option to settle only within direct debts, never paying someone you don't know.
- Pending vs confirmed states, like a banking app.

### E06 Activity & dashboard
Delivers the group activity feed and the personal dashboard (you owe / you're owed across all groups). Done when every change in a group appears in its feed and the dashboard totals match the group balances. Moves OKR-4, OKR-5. Needs E03, E04 and E05 events.

### E07 Organise & export
Delivers edit history per expense, categories and filters, search by description, and CSV export of a group's expenses and payments. Done when a member can find last month's taxi expense in two steps and export the group to CSV. Needs E03 and E05.

### E08 Reminders
Delivers a private, opt-in reminder digest for members who have owed money for 14+ days. Done when an opted-in member gets one digest, never a public message. Moves OKR-4. Needs E04 and E01 (email).

## Deferred decisions and risks

| ID | Decision or question | Settled by | Needed by |
|---|---|---|---|
| **OQ-1** | Sign-in method (email magic link, OAuth, or password) and the email provider | Winston (architect), with E01 | Before E01 |
| **OQ-2** | Store a participant-share row per participant from day one, or compute equal shares on the fly? It decides how expensive the unequal-splits change will be. | Winston (architect) | Before E03 |
| **OQ-3** | Fewest payments across the whole group, or within direct debts only, as the default | E05 | Before E05 |
| **OQ-4** | Reminder timing, and the email provider for digests | E08 | Before E08 |
| **OQ-5** | How the seeded dev user stands in for sign-in until E01, and how it's removed | Winston (architect) | Before E02 |

**Risks to the whole**
- **Receiver confirmation adds friction** (E05, the epic the product owner is least sure about). Mitigation: watch the unconfirmed-settlements counter-metric from day one, and test the flow with real groups as soon as E05 ships.
- **Rounding errors break trust** (OKR-1). Mitigation: INV-1, a pure balance module with unit tests, and the zero-sum check on every write.
- **Scope is ambitious** for one release. Mitigation: the core loop ships and is validated first; E07 and E08 are the first to move to a later release if time runs short.
