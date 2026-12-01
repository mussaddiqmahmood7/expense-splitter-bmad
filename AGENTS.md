<!-- bmad:context -->
<!-- Verified 2026-12-01 against 2af26f2. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## Expense Splitter

A web app for splitting group expenses. Single Next.js repo (App Router, route handlers for the API), TypeScript, PostgreSQL via Drizzle, Zod for input validation. Planning documents and story tickets live in `_bmad-output/`. The BMAD config is in `_bmad/`.

## Policy

- Use only Claude or Gemini models. Never set thinking effort above `high`; `xhigh`, `max` and `ultrathink` are not allowed. Use `medium` unless a story's routing block says otherwise.
- Route each story by its `developer` and `reviewer` block. Tiers: quick = Claude Haiku 5.5, standard = Claude Sonnet 5.5, deep = Claude Opus 5.5. Stories are built and reviewed by Claude subagents: the reviewer is a fresh-context Claude Opus 5.5 subagent, and QA (tests plus browser screenshots) is a separate Claude subagent. Gemini (Gemini 3.8 Flash) is used only for light work such as logs, captions and PR text, never for story review.
- Size every story to at most one developer-day of work. Split anything bigger before building.
- Work only on the approved story. Stop after each feature (epic) is complete and wait for the human before starting the next one.
- When a review finds a problem, the developer agent fixes it and the reviewer re-checks. After 2 fix rounds without passing, stop and ask the human.
- The human decides whether a change request is small (direct edit) or major (PRD update, then re-slice the stories). Never pick the route yourself; ask.
- Never add a dependency without the human's approval. Name the package and why it is needed.
- Never use `any`; use `unknown` plus narrowing, or a precise type.
- Never push to `main`. Use one branch per feature (`feat/<epic-slug>`), conventional commit messages, and one PR per feature. Open the PR, but never merge it; the human merges after CI passes.

## Running and verifying

- First run: `docker compose up -d --wait` (PostgreSQL 18 on port 55432, databases `app` and `app_test`), `cp .env.example .env`, `pnpm install`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev` (http://localhost:3000).
- Gate before every PR: `pnpm check` (runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`). Tests use the `app_test` database and reset it on each run.
- Schema change: edit `src/server/db/schema.ts`, then `pnpm db:generate` and `pnpm db:migrate`. Never edit generated files in `drizzle/`.
- The current user is the seeded dev user (Sam) via `DEV_USER_ID` until accounts land; read it only through `getCurrentUser()`.

<!-- /bmad:context -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
