---
title: "Expense Splitter: product brief"
template: brief
version: 1.3.0
status: final
created: "2026-12-01"
updated: "2026-12-01"
sources:
  - _bmad-output/brainstorm-group-expense-splitter/brainstorm-group-expense-splitter.md
  - _bmad-output/brainstorm-group-expense-splitter/ideas.md
---

# Expense Splitter: product brief

## Executive summary

Expense Splitter is a mobile-first web app for small groups (friends on a trip, flatmates, an office team) to log shared costs and settle up fairly. It is built for the person who always ends up paying first and then chasing everyone in a chat thread or a spreadsheet: the group accountant.

Splitting apps already exist, and most groups still fall back to chat and mental math. They don't trust the numbers they see. Expense Splitter makes every balance explain itself: each number shows the expenses behind it, totals always add up to the cent, and a payment only counts once the receiver confirms it. Core splitting is never behind a paywall.

The first version covers the full loop from "I paid" to "we're all settled": accounts, groups, equal-split expenses, explained balances, a settle-up plan with the fewest payments, an activity feed, and a personal dashboard. Unequal splits are left out on purpose and come next.

## Problem

In any group that shares costs, one person ends up as the group accountant. They pay for the taxi, the dinner or the team lunch, then reconstruct who owes what from chat messages and memory, and chase people for small amounts. Today they cope with chat threads ("who paid for the pizza?"), a shared spreadsheet that drifts out of date, or rounding everything off and absorbing the loss.

What it costs them: time spent reconciling, money lost to "let's just call it even", and awkward conversations when numbers don't match and nobody can show why.

[ASSUMPTION: this is based on the product owner's own experience in office and friend groups; no user research or survey data exists yet. Validate it with 5 to 10 group accountants before scaling.]

## Solution

A web app where the group logs each shared cost in seconds and the app keeps a live, explainable balance for everyone.

- **Log it once:** the payer adds amount, description and date; it splits equally across the group, and anyone who didn't take part can be left out of that expense. This answers the chat-and-memory problem.
- **See where you stand:** each member sees what they owe or are owed, and can open "why is my balance this?" to see every expense and payment behind the number. This answers the "the numbers don't add up" problem.
- **Settle with the fewest payments:** the app proposes a settle-up plan with the fewest transfers. The payer records a payment and the receiver confirms it. This answers the chasing problem.
- **Nothing changes silently:** every add, edit, delete and payment appears in the group's activity feed.

## What makes it different

The alternatives are doing nothing (chat and mental math), a shared spreadsheet, or an existing splitting app.

- **Against chat and spreadsheets:** a balance that is always current and always adds up, with no formulas to maintain.
- **Against existing splitting apps:** transparency as the core feature. Every balance shows its working down to the cent, settlements need the receiver's confirmation, and the activity feed makes every change visible. Core splitting is never paywalled.

[ASSUMPTION: transparency is a strong enough reason to switch for someone who already uses a splitting app. What would change this: if early users rate "I trust the numbers" as no better than their current tool, the differentiation falls back to speed and simplicity.]

## Who it serves

- **Primary: the group accountant.** The colleague who organises the team lunch, the friend who books the trip, the flatmate who pays the rent. They need a record everyone trusts and fewer chasing conversations. Success for them: they stop being the accountant, because the app does it.
- **Secondary: the other group members.** They need to know quickly and without awkwardness what they owe, and to settle it in one step.

## Success criteria

Targets are starting assumptions, to be re-set after the first month of real use.

- **Trust:** zero confirmed "totals don't add up" defects. Every group's balances sum to exactly zero, checked automatically on every write.
- **Speed:** median time to log an expense is under 10 seconds from opening the add form.
- **Closure:** at least 50% of groups with expenses reach "all settled" within 30 days. [ASSUMPTION]
- **Return use:** at least 40% of new groups log a second expense within 7 days. [ASSUMPTION]
- **Stop signal:** if fewer than 20% of new groups log a second expense within 7 days after the first two months, the logging flow or the premise needs rethinking before adding features.

## Scope

**In the first version:**
- Accounts (sign up and sign in)
- Groups and members: create a group with name, emoji and currency; invite by link; owner and member roles; archive
- Expenses: fast add, equal split, leave people out of one expense, edit and delete
- Balances with a "why is my balance this?" breakdown, money held as integer cents
- Settle up: fewest-payments plan, record a payment, receiver confirms
- Group activity feed and a personal dashboard across all groups
- Should-haves: edit history per expense, categories and filters, search, CSV export, reminder digest

**Left out of the first version:**
- Unequal splits (percentages, exact amounts, shares): next, as the first change after launch
- Receipts, recurring expenses, multiple currencies, group stats (could-haves, later)
- In-app payments, offline mode, admin panel, leaderboards, itemised bill split (won't)

## Vision

Within two or three years, the default way small groups handle shared money: the group accountant role disappears because the app is trusted to hold the record. Later steps follow the same transparency principle: unequal and itemised splits, receipts, recurring costs and multiple currencies.
